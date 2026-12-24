import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { contractRepository } from '../../../../src/repositories/payroll/payroll.contract.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/payroll/payroll.contract.repository.js', () => ({
  contractRepository: {
    list: vi.fn(), findById: vi.fn(), employeeIds: vi.fn(), remove: vi.fn(), setStatus: vi.fn(), update: vi.fn(), create: vi.fn(),
    joiningDate: vi.fn(async () => null), overlapping: vi.fn(async () => []), hasPayslips: vi.fn(async () => false), payslipMonths: vi.fn(async () => null), workDefaults: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(contractRepository);
const HR_EXECUTIVE = { id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false };
const SUPER_ADMIN = { id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true };
const KEYS = ['payroll.contract.view', 'payroll.contract.create', 'payroll.contract.edit', 'payroll.contract.delete'];

/** Signs in as employee 7 (an HR executive unless another role is given) holding contract view / create / edit / delete over everyone. */
async function signedInAsHrExecutive(role = HR_EXECUTIVE) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [role], grants: KEYS.map((key) => ({ role_id: role.id, key, scope: 'all' as const })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const ROW = (id: number, employeeId: number, status = 'active') => ({ id, employee_id: employeeId, contract_name: `C${id}`, contract_status: status, contract_start_date: '2026-01-01', contract_end_date: null, wage_type: 'monthly', wage: 5000, annual_basic: 60000, salary_structure_id: 2, salary_structure: 'Standard', employee_name: 'X', employee_badge_id: null, employee_photo_url: null });
// Ranks are remembered between requests, so each test uses employees of its own.
beforeEach(() => { vi.clearAllMocks(); access.ranksOf.mockImplementation(async () => new Map()); });

describe('contracts and the HR ladder', () => {
  it('rows say what the viewer may do: not an HR peer or above, not their own, not an ended contract', async () => {
    access.ranksOf.mockImplementation(async () => new Map([[51, 2], [52, 3]])); // 51 an HR executive, 52 the HR manager
    repo.list.mockResolvedValue({ rows: [ROW(1, 50), ROW(2, 51), ROW(3, 52), ROW(4, 7), ROW(5, 53, 'terminated')] as never, total: 5 });
    const res = await (await signedInAsHrExecutive()).get('/api/contracts');
    const can = Object.fromEntries(res.body.data.map((row: { id: number; can: object }) => [row.id, row.can]));
    expect(can[1]).toEqual({ edit: true, delete: true });
    expect(can[2]).toEqual({ edit: false, delete: false });
    expect(can[3]).toEqual({ edit: false, delete: false });
    expect(can[4]).toEqual({ edit: false, delete: false });
    expect(can[5]).toEqual({ edit: false, delete: true });
  });

  it('nobody makes or changes their own contract: not HR, not even a Super Admin who is also an employee', async () => {
    const contract = { contract_name: 'Mine', employee_id: 7, contract_status: 'draft', contract_start_date: '2026-01-01', wage_type: 'hourly', hourly_wage: 90, daily_leave_amount_base: 'gross_pay', daily_leave_amount_divisor: 'working_days' };
    repo.employeeIds.mockResolvedValue([7]);
    for (const role of [HR_EXECUTIVE, { id: 5, key: 'hr_manager', name: 'HR Manager', grants_all: false }, SUPER_ADMIN]) {
      const agent = await signedInAsHrExecutive(role);
      const create = await agent.post('/api/contracts').send(contract);
      expect(create.status).toBe(403);
      expect(create.body.message).toMatch(/can't make or change your own contract\. Ask .*Super Admin/);
      expect((await agent.put('/api/contracts/9').send(contract)).status).toBe(403);
      expect((await agent.patch('/api/contracts/9/status').send({ contract_status: 'active' })).status).toBe(403);
    }
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setStatus).not.toHaveBeenCalled();
  });

  it('an HR executive cannot edit, change the status of, or delete the contract of someone at or above their rank', async () => {
    access.ranksOf.mockImplementation(async () => new Map([[61, 3]]));
    repo.employeeIds.mockResolvedValue([61]);
    repo.findById.mockResolvedValue({ ...ROW(9, 61), department: 'HR' } as never);
    const agent = await signedInAsHrExecutive();
    const edit = await agent.put('/api/contracts/9').send({ contract_name: 'C', employee_id: 61, contract_status: 'active', contract_start_date: '2026-01-01', wage_type: 'monthly', annual_basic: 60000, salary_structure_id: 2, employer_contributions: false, deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true, deduction_for_one_leave_amount: 0, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'working_days' });
    expect(edit.status).toBe(403);
    expect(edit.body.message).toMatch(/You cannot change the contract of/);
    expect((await agent.patch('/api/contracts/9/status').send({ contract_status: 'draft' })).status).toBe(403);
    expect((await agent.post('/api/contracts/bulk-delete').send({ ids: [9] })).status).toBe(403);
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.setStatus).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
