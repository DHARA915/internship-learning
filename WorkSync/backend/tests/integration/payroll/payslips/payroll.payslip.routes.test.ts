import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { payslipRepository } from '../../../../src/repositories/payroll/payroll.payslip.repository.js';
import { employeesInScope } from '../../../../src/repositories/access/access.scope.js';
import { calculatePayslip } from '../../../../src/services/payroll/payroll.payslip.calculator.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/payroll/payroll.payslip.repository.js', () => ({
  payslipRepository: {
    list: vi.fn(), findById: vi.fn(), linesOf: vi.fn(), employeeIds: vi.fn(), statusesOf: vi.fn(), employeeNames: vi.fn(), existing: vi.fn(),
    snapshotMeta: vi.fn(), save: vi.fn(), setStatus: vi.fn(), removeDrafts: vi.fn(), eligible: vi.fn(), draftHolders: vi.fn(),
  },
}));
vi.mock('../../../../src/services/payroll/payroll.payslip.calculator.js', () => ({ calculatePayslip: vi.fn() }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(payslipRepository);
const calculate = vi.mocked(calculatePayslip);
const inScope = vi.mocked(employeesInScope);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const URL = '/api/payroll/payslips';

/** Signs in as employee 7 holding exactly these keys, each with the given scope. */
async function signedIn(scope: 'own' | 'all', ...keys: string[]) { return signedInAs(ROLE, scope, ...keys); }
async function signedInAs(role: typeof ROLE, scope: 'own' | 'all', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [role], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const key = (action: string) => `payroll.payslip.${action}`;

const ROW = {
  id: 1, employee_id: 3, employee_name: 'Mia Chen', badge_id: 'EMP0003', employee_photo_url: null, department: 'Sales', job_position: 'Rep', status: 'draft' as const,
  period_start: '2026-11-01', period_end: '2026-11-30', paid_on: null, basic: 6500, gross: 9400, deductions: 900, loss_of_pay_amount: 866.67, net: 7633.33,
  wage_type: 'monthly' as const, loss_of_pay_days: 4, lost_minutes: 0,
};
const OK = {
  ok: true as const, employee_id: 3, month: '2026-11', contract_id: 9, contract_name: 'Standard', wage_type: 'monthly' as const, structure_id: 2,
  days: { employed_working: 21, present: 17, paid_leave: 0, week_off: 8, holiday: 1, calendar: 30, working: 21, not_employed: 0, unpaid_leave: 0, absent: 4, loss_of_pay: 4, paid: 26, overtime_minutes: 0, worked_minutes: 0, paid_leave_minutes: 0, expected_minutes: 0, lost_minutes: 0, short_minutes: 0 },
  amounts: { lines: [], monthly_ctc: 13000, basic: 6500, allowances: 2900, overtime: 0, gross: 9400, loss_of_pay: 866.67, deductions: 900, net: 7633.33, paid_days: 26, hourly_rate: 0 },
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.list.mockResolvedValue({ rows: [ROW], total: 1 });
  repo.findById.mockResolvedValue({ ...ROW });
  repo.linesOf.mockResolvedValue([]);
  repo.employeeIds.mockResolvedValue([3]);
  repo.statusesOf.mockResolvedValue([{ id: 1, employee_id: 3, status: 'draft', employee_name: 'Mia Chen' }]);
  repo.employeeNames.mockResolvedValue([{ id: 3, name: 'Mia Chen', badge_id: 'EMP0003' }]);
  repo.existing.mockResolvedValue([]);
  repo.snapshotMeta.mockResolvedValue({ employee_name: 'Mia Chen', badge_id: 'EMP0003', department: 'Sales', job_position: 'Rep', structure_name: 'Standard' });
  repo.save.mockResolvedValue(11);
  repo.setStatus.mockResolvedValue([1]);
  repo.removeDrafts.mockResolvedValue([1]);
  access.ranksOf.mockImplementation(async () => new Map());
  inScope.mockResolvedValue(true);
  calculate.mockResolvedValue(OK);
});

describe('/api/payroll/payslips', () => {
  it('requires a session and a permission', async () => {
    expect((await request(createApp()).get(URL)).status).toBe(401);
    expect((await (await signedIn('all', 'payroll.contract.view')).get(URL)).status).toBe(403);
  });

  it('lists with the viewer scope and says what each row allows', async () => {
    const res = await (await signedIn('all', key('view'), key('approve'), key('export'))).get(`${URL}?status=draft,confirmed&month=2026-11&sort=net`);
    expect(res.status).toBe(200);
    expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({ status: ['draft', 'confirmed'], month: '2026-11', sort: 'net' }), expect.objectContaining({ scope: 'all' }));
    expect(res.body.data[0].can).toMatchObject({ confirm: true, download: true, delete: false });
  });

  it('an employee sees only their own payslips, never a draft', async () => {
    const agent = await signedIn('own', key('view'));
    await agent.get(URL);
    expect(repo.list).toHaveBeenCalledWith(expect.anything(), { scope: 'own', employeeId: 7 });
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 7, status: 'draft' });
    expect((await agent.get(`${URL}/1`)).status).toBe(404);
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 7, status: 'confirmed' });
    expect((await agent.get(`${URL}/1`)).status).toBe(200);
  });

  it('HR can ask for My Payslips (view=own) and for everyone else\'s (view=team); anything else is ignored', async () => {
    const agent = await signedIn('all', key('view'));
    await agent.get(`${URL}?view=own`);
    expect(repo.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }), expect.objectContaining({ scope: 'all' }));
    await agent.get(`${URL}?view=team`);
    expect(repo.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }), expect.objectContaining({ scope: 'all' }));
    await agent.get(`${URL}?view=everyone`);
    expect(repo.list).toHaveBeenLastCalledWith(expect.not.objectContaining({ view: expect.anything() }), expect.anything());
  });

  it('HR never reads their own draft (it is not theirs until it is confirmed) but opens other people\'s', async () => {
    const agent = await signedIn('all', key('view'));
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 7, status: 'draft' });
    expect((await agent.get(`${URL}/1`)).status).toBe(404);
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 3, status: 'draft' });
    expect((await agent.get(`${URL}/1`)).status).toBe(200);
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 7, status: 'paid', paid_on: '2026-12-02' });
    expect((await agent.get(`${URL}/1`)).status).toBe(200);
  });

  it('an employee cannot open someone else\'s payslip', async () => {
    inScope.mockResolvedValue(false);
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 3, status: 'paid', paid_on: '2026-12-02' });
    expect((await (await signedIn('own', key('view'))).get(`${URL}/1`)).status).toBe(403);
  });
});

describe('generating payslips', () => {
  const BODY = { month: '2026-11', employee_ids: [3] };

  it('previews what would be made without saving anything', async () => {
    const res = await (await signedIn('all', key('create'))).post(`${URL}/preview`).send(BODY);
    expect(res.status).toBe(200);
    expect(res.body.rows[0]).toMatchObject({ employee_id: 3, outcome: 'create', net: 7633.33 });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('the preview says how the month went: present, absent, leave, week off, holiday, working days, paid days and overtime', async () => {
    const res = await (await signedIn('all', key('create'))).post(`${URL}/preview`).send(BODY);
    expect(res.body.rows[0].days).toEqual({ present: 17, absent: 4, paid_leave: 0, unpaid_leave: 0, week_off: 8, holiday: 1, working: 21, paid: 26, overtime_minutes: 0 });
  });

  it('shows why an employee is skipped, and a draft that exists is made again', async () => {
    calculate.mockResolvedValueOnce({ ok: false, employee_id: 3, month: '2026-11', reason: '2 attendance days are not confirmed yet.', summary: { present: 15, absent: 0, paid_leave: 0, unpaid_leave: 0, week_off: 8, holiday: 1, working: 21, paid: 28, overtime_minutes: 0 } });
    const agent = await signedIn('all', key('create'));
    expect((await agent.post(`${URL}/preview`).send(BODY)).body.rows[0]).toMatchObject({ outcome: 'skip', reason: expect.stringContaining('not confirmed'), days: expect.objectContaining({ present: 15 }) });
    repo.existing.mockResolvedValue([{ id: 1, employee_id: 3, status: 'draft', gross: 9400, net: 7633.33 }]);
    expect((await agent.post(`${URL}/preview`).send(BODY)).body.rows[0].outcome).toBe('refresh');
    repo.existing.mockResolvedValue([{ id: 1, employee_id: 3, status: 'confirmed', gross: 9400, net: 7633.33 }]);
    // A confirmed payslip is left alone, but the row still shows what it was made with and how the month went.
    expect((await agent.post(`${URL}/preview`).send(BODY)).body.rows[0]).toMatchObject({ outcome: 'skip', reason: expect.stringContaining('Already confirmed'), gross: 9400, net: 7633.33, days: expect.objectContaining({ present: 17, working: 21 }) });
  });

  it('creates drafts, reports what it made and what it skipped', async () => {
    calculate.mockImplementation(async (employeeId) => (employeeId === 3 ? OK : { ok: false, employee_id: employeeId, month: '2026-11', reason: 'No active, expired or terminated contract covers this month.' }));
    const res = await (await signedIn('all', key('create'))).post(`${URL}/generate`).send({ month: '2026-11', employee_ids: [3, 4] });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ created: 1, refreshed: 0, ids: [11], skipped: [{ employee_id: 4, reason: expect.stringContaining('No active') }] });
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('needs the create permission and a valid body', async () => {
    expect((await (await signedIn('all', key('view'))).post(`${URL}/generate`).send(BODY)).status).toBe(403);
    const agent = await signedIn('all', key('create'));
    expect((await agent.post(`${URL}/generate`).send({ month: 'November', employee_ids: [3] })).status).toBe(422);
    expect((await agent.post(`${URL}/generate`).send({ month: '2026-11', employee_ids: [] })).status).toBe(422);
  });

  it('an HR executive cannot make the payslip of someone at or above their rank', async () => {
    access.ranksOf.mockImplementation(async () => new Map([[3, 2]])); // employee 3 is an HR executive too
    const agent = await signedInAs({ id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false }, 'all', key('create'));
    const res = await agent.post(`${URL}/generate`).send(BODY);
    expect(res.status).toBe(403);
    expect(repo.save).not.toHaveBeenCalled();
  });
});

describe('who can be given a payslip for a month', () => {
  it('lists only the employees the repository found for the month, in the viewer scope, without anyone above their rank', async () => {
    repo.draftHolders.mockResolvedValue([]);
    repo.eligible.mockResolvedValue([{ id: 21, name: 'Mia Chen', badge_id: 'EMP0021' }, { id: 22, name: 'Noah Park', badge_id: 'EMP0022' }]);
    access.ranksOf.mockImplementation(async () => new Map([[22, 2]])); // employee 22 is an HR executive too (ids not used by other tests: ranks are remembered)
    const agent = await signedInAs({ id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false }, 'all', key('create'));
    const res = await agent.get(`${URL}/eligible?month=2026-11`);
    expect(res.status).toBe(200);
    expect(res.body.rows).toEqual([{ id: 21, name: 'Mia Chen', badge_id: 'EMP0021' }]);
    expect(res.body.drafts).toEqual([]);
    expect(repo.eligible).toHaveBeenCalledWith('2026-11', expect.objectContaining({ scope: 'all' }));
  });

  it('also returns people who have a draft for the month but are no longer offered, so the preview accounts for every draft in the list', async () => {
    repo.eligible.mockResolvedValue([{ id: 31, name: 'Mia Chen', badge_id: 'EMP0031' }]);
    repo.draftHolders.mockResolvedValue([{ id: 31, name: 'Mia Chen', badge_id: 'EMP0031' }, { id: 32, name: 'Leo Park', badge_id: 'EMP0032' }]);
    const res = await (await signedIn('all', key('create'))).get(`${URL}/eligible?month=2026-11`);
    expect(res.body.rows.map((row: { id: number }) => row.id)).toEqual([31]);
    expect(res.body.drafts).toEqual([{ id: 32, name: 'Leo Park', badge_id: 'EMP0032' }]);
  });

  it('needs the create permission and a month', async () => {
    expect((await (await signedIn('all', key('view'))).get(`${URL}/eligible?month=2026-11`)).status).toBe(403);
    expect((await (await signedIn('all', key('create'))).get(`${URL}/eligible`)).status).toBe(422);
  });

  it('has no make-again route any more', async () => {
    expect((await (await signedIn('all', key('create'))).post(`${URL}/1/regenerate`)).status).toBe(404);
  });
});

describe('payslip status', () => {
  it('confirming needs the approve permission', async () => {
    expect((await (await signedIn('all', key('create'))).post(`${URL}/confirm`).send({ ids: [1] })).status).toBe(403);
    const res = await (await signedIn('all', key('approve'))).post(`${URL}/confirm`).send({ ids: [1] });
    expect(res.body).toEqual({ done: 1, skipped: [] });
    expect(repo.setStatus).toHaveBeenCalledWith([1], ['draft'], 'confirmed', 5, undefined);
  });

  it('says what was left alone and why', async () => {
    repo.setStatus.mockResolvedValue([]);
    repo.statusesOf.mockResolvedValue([{ id: 1, employee_id: 3, status: 'paid', employee_name: 'Mia Chen' }]);
    const res = await (await signedIn('all', key('approve'))).post(`${URL}/confirm`).send({ ids: [1] });
    expect(res.body.done).toBe(0);
    expect(res.body.skipped[0]).toMatch(/Mia Chen: is paid, not draft/);
  });

  it('marks paid with a date that is not in the future and not before the month ended', async () => {
    const agent = await signedIn('all', key('approve'));
    repo.findById.mockResolvedValue({ ...ROW, status: 'confirmed' });
    expect((await agent.post(`${URL}/mark-paid`).send({ ids: [1], paid_on: '2999-01-01' })).body.errors.paid_on).toMatch(/future/);
    expect((await agent.post(`${URL}/mark-paid`).send({ ids: [1], paid_on: '2026-11-15' })).body.errors.paid_on).toMatch(/before the month ended/);
    expect((await agent.post(`${URL}/mark-paid`).send({ ids: [1], paid_on: 'soon' })).status).toBe(422);
    const ok = await agent.post(`${URL}/mark-paid`).send({ ids: [1], paid_on: '2026-12-02' });
    expect(ok.status).toBe(200);
    expect(repo.setStatus).toHaveBeenCalledWith([1], ['confirmed'], 'paid', 5, '2026-12-02');
  });

  it('deletes only drafts and says which were kept', async () => {
    const agent = await signedIn('all', key('delete'));
    expect((await agent.post(`${URL}/bulk-delete`).send({ ids: [1] })).body).toEqual({ done: 1, skipped: [] });
    repo.removeDrafts.mockResolvedValue([]);
    repo.statusesOf.mockResolvedValue([{ id: 1, employee_id: 3, status: 'confirmed', employee_name: 'Mia Chen' }]);
    expect((await agent.post(`${URL}/bulk-delete`).send({ ids: [1] })).body.skipped[0]).toMatch(/Only a draft can be deleted/);
  });
});

describe('payslip PDF', () => {
  it('an employee downloads their own confirmed payslip as a PDF', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 7, status: 'confirmed', structure_name: null, contract_name: 'Standard', calendar_days: 30, working_days: 21, loss_of_pay_days: 4, paid_days: 26 });
    const res = await (await signedIn('own', key('view'), key('export'))).get(`${URL}/1/pdf`).buffer(true).parse((response, done) => {
      const chunks: Buffer[] = []; response.on('data', (chunk: Buffer) => chunks.push(chunk)); response.on('end', () => done(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect((res.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
  });

  it('needs the export permission', async () => {
    expect((await (await signedIn('all', key('view'))).get(`${URL}/1/pdf`)).status).toBe(403);
  });
});
