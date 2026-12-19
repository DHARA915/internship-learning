import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { payrollDashboardRepository } from '../../../../src/repositories/payroll/payroll.dashboard.repository.js';
import { payslipRepository } from '../../../../src/repositories/payroll/payroll.payslip.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.dashboard.repository.js', () => ({
  payrollDashboardRepository: {
    ownLatest: vi.fn(), ownRecent: vi.fn(), ownYear: vi.fn(), ownContract: vi.fn(), monthTotals: vi.fn(), companyByMonth: vi.fn(), byDepartment: vi.fn(), withPayslip: vi.fn(), contractCounts: vi.fn(), endingSoon: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/payroll/payroll.payslip.repository.js', () => ({ payslipRepository: { eligible: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(payrollDashboardRepository);
const payslips = vi.mocked(payslipRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const DASH = 'payroll.dashboard.view';

/** Signs in as employee 3 holding these keys at the given scope; none given = Super Admin (no employee record). */
async function signedIn(scope: 'own' | 'all', ...keys: string[]) { return signedInAs(ROLE, scope, ...keys); }
async function signedInAs(role: typeof ROLE, scope: 'own' | 'all', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: keys.length ? 3 : null });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [role], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] });
  access.ranksOf.mockImplementation(async () => new Map());
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

beforeEach(() => {
  vi.clearAllMocks();
  repo.ownLatest.mockResolvedValue({ id: 1, period_start: '2026-11-01', gross: 9400, deductions: 1766.67, net: 7633.33, status: 'paid' });
  repo.ownRecent.mockResolvedValue([]);
  repo.ownYear.mockResolvedValue({ year: 2026, payslips: 1, gross: 9400, deductions: 1766.67, net: 7633.33, by_month: [{ month: 11, gross: 9400, net: 7633.33 }] });
  repo.ownContract.mockResolvedValue(null);
  repo.monthTotals.mockResolvedValue({ totals: { payslips: 3, gross: 30000, deductions: 5000, net: 25000 }, by_status: { draft: 1, confirmed: 1, paid: 1 } });
  repo.companyByMonth.mockResolvedValue([]);
  repo.byDepartment.mockResolvedValue([{ name: 'Sales', count: 3, net: 25000 }]);
  repo.withPayslip.mockResolvedValue(new Set([11]));
  repo.contractCounts.mockResolvedValue({ active: 12, draft: 1 });
  repo.endingSoon.mockResolvedValue([]);
  payslips.eligible.mockResolvedValue([{ id: 11, name: 'Mia Chen', badge_id: 'EMP0011' }, { id: 12, name: 'Leo Park', badge_id: 'EMP0012' }]);
});

describe('GET /api/payroll/dashboard', () => {
  it('needs a session and the dashboard permission', async () => {
    expect((await request(createApp()).get('/api/payroll/dashboard')).status).toBe(401);
    expect((await (await signedIn('own', 'payroll.payslip.view')).get('/api/payroll/dashboard')).status).toBe(403);
  });

  it('an employee (or a reporting manager, who has the same scope) sees only their own pay, even when they ask for the company', async () => {
    const agent = await signedIn('own', DASH, 'payroll.contract.view');
    const res = await agent.get('/api/payroll/dashboard?view=company');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ view: 'own', company: null, own: { latest: { net: 7633.33 }, year: { net: 7633.33 } } });
    expect(repo.ownLatest).toHaveBeenCalledWith(3);
    expect(repo.monthTotals).not.toHaveBeenCalled();
  });

  it('HR sees the company: the last finished month, its totals by status, who still has no payslip, and the contracts', async () => {
    const res = await (await signedIn('all', DASH, 'payroll.contract.view')).get('/api/payroll/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.view).toBe('company');
    const month: string = res.body.company.month;
    expect(month < res.body.today.slice(0, 7)).toBe(true); // a finished month
    expect(res.body.company).toMatchObject({
      totals: { payslips: 3, net: 25000 }, by_status: { draft: 1, confirmed: 1, paid: 1 }, to_generate: { count: 1, people: [{ id: 12, name: 'Leo Park' }] },
      by_department: [{ name: 'Sales' }], contracts: { active: 12, draft: 1 },
    });
  });

  it('HR can also ask for their own pay, and a month later than the last finished one is brought back to it', async () => {
    const agent = await signedIn('all', DASH);
    expect((await agent.get('/api/payroll/dashboard?view=own')).body.view).toBe('own');
    const late = await agent.get('/api/payroll/dashboard?view=company&month=2099-01');
    expect(late.body.company.month < late.body.today.slice(0, 7)).toBe(true);
    const past = await agent.get('/api/payroll/dashboard?month=2026-10');
    expect(past.body.company.month).toBe('2026-10');
  });

  it('contracts only show to someone who may view them; the Super Admin (no employee record) sees only the company', async () => {
    const hr = await (await signedIn('all', DASH)).get('/api/payroll/dashboard');
    expect(hr.body.company.contracts).toBeNull();
    expect(repo.contractCounts).not.toHaveBeenCalled();
    const admin = await (await signedIn('all')).get('/api/payroll/dashboard?view=own');
    expect(admin.status).toBe(403); // no keys at all
  });

  it('the people still to be paid leave out anyone the viewer may not act on (the HR ladder)', async () => {
    payslips.eligible.mockResolvedValue([{ id: 41, name: 'Mia Chen', badge_id: 'EMP0041' }, { id: 42, name: 'Noah Park', badge_id: 'EMP0042' }]);
    repo.withPayslip.mockResolvedValue(new Set());
    const agent = await signedInAs({ id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false }, 'all', DASH);
    access.ranksOf.mockImplementation(async () => new Map([[42, 3]])); // employee 42 is the HR manager (ids used by no other test: ranks are remembered)
    const res = await agent.get('/api/payroll/dashboard');
    expect(res.body.company.to_generate).toEqual({ count: 1, people: [{ id: 41, name: 'Mia Chen', badge_id: 'EMP0041' }] });
  });
});
