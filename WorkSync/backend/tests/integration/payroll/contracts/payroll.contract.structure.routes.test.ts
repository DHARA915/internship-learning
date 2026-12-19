import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { contractRepository } from '../../../../src/repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { salaryStructureRepository } from '../../../../src/repositories/payroll/payroll.salaryStructure.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.contract.repository.js', () => ({
  contractRepository: { joiningDate: vi.fn(async () => null), overlapping: vi.fn(async () => []), hasPayslips: vi.fn(async () => false), payslipMonths: vi.fn(async () => null), workDefaults: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), employeeIds: vi.fn(async (ids: number[]) => ids.map(() => 1)) },
}));
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({ employeeRepository: { exists: vi.fn() } }));
vi.mock('../../../../src/repositories/payroll/payroll.salaryStructure.repository.js', () => ({
  salaryStructureRepository: { findById: vi.fn(), options: vi.fn(), lines: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const contracts = vi.mocked(contractRepository);
const structures = vi.mocked(salaryStructureRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };

/** Signs in as someone holding exactly these keys (none given = Super Admin). */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

const CONTRACT = {
  contract_name: 'Daniel Nguyen — Standard', employee_id: 3, contract_status: 'active', contract_start_date: '2024-01-01',
  wage_type: 'monthly', pay_frequency: 'monthly', annual_basic: 156000, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'calendar_days',
  department_id: 1, job_position_id: 2,
};
const ACTIVE = { id: 2, name: 'Standard Employee', description: null, pay_type: 'monthly' as const, is_active: true, created_at: '', updated_at: '' };

beforeEach(() => {
  vi.clearAllMocks();
  contracts.workDefaults.mockResolvedValue({ department_id: 1, job_position_id: 2, job_role_id: null, department: 'Sales', job_position: 'Rep', job_role: null, date_joining: '2024-01-01', is_full_time: true });
  vi.mocked(employeeRepository).exists.mockResolvedValue(true);
  contracts.create.mockResolvedValue(5);
  contracts.update.mockResolvedValue(true);
  contracts.findById.mockResolvedValue({ id: 5, salary_structure_id: null } as never);
  structures.findById.mockResolvedValue(ACTIVE);
  structures.lines.mockResolvedValue([]);
  structures.options.mockResolvedValue([{ id: 2, name: 'Standard Employee', is_active: true, pay_type: 'monthly' }]);
});

describe('A contract and its salary structure', () => {
  it('saves the chosen structure by id', async () => {
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 2 });
    expect(res.status).toBe(201);
    expect(contracts.create).toHaveBeenCalledWith(expect.objectContaining({ salary_structure_id: 2 }));
  });

  it('a Monthly contract needs a structure: it says which allowances and deductions apply', async () => {
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: '' });
    expect(res.status).toBe(422);
    expect(res.body.errors.salary_structure_id).toMatch(/Choose the salary structure/);
    expect(contracts.create).not.toHaveBeenCalled();
  });

  it('keeps the employer-contributions flag on a Monthly contract, and never on an Hourly one', async () => {
    const agent = await signedIn();
    await agent.post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 2, employer_contributions: true });
    expect(contracts.create).toHaveBeenLastCalledWith(expect.objectContaining({ employer_contributions: true }));
    await agent.post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 2 });
    expect(contracts.create).toHaveBeenLastCalledWith(expect.objectContaining({ employer_contributions: false }));
    await agent.post('/api/contracts').send({ ...CONTRACT, wage_type: 'hourly', hourly_wage: 25, annual_basic: null, salary_structure_id: '', employer_contributions: true });
    expect(contracts.create).toHaveBeenLastCalledWith(expect.objectContaining({ employer_contributions: false }));
  });

  it('refuses a structure whose deductions are more than the gross pay: take-home would be negative', async () => {
    structures.lines.mockResolvedValue([{ structure_id: 2, component_id: 1, name: 'Big Deduction', kind: 'deduction', calc_type: 'fixed', value: 20000, component_active: true }]);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 2 });
    expect(res.status).toBe(422);
    expect(res.body.errors.salary_structure_id).toMatch(/more than the gross pay/);
    expect(contracts.create).not.toHaveBeenCalled();
  });

  it('an Hourly contract may have no structure', async () => {
    expect((await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, wage_type: 'hourly', hourly_wage: 25, annual_basic: null, salary_structure_id: '' })).status).toBe(201);
    expect(contracts.create).toHaveBeenCalledWith(expect.objectContaining({ salary_structure_id: null, annual_basic: null }));
  });

  it('refuses a structure of the other pay type, under the field', async () => {
    structures.findById.mockResolvedValue({ ...ACTIVE, pay_type: 'hourly' });
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 2 });
    expect(res.body.errors.salary_structure_id).toBe('"Standard Employee" is a hourly structure. Choose a monthly one.');
  });

  it('refuses a structure that is gone, under the field', async () => {
    structures.findById.mockResolvedValue(undefined);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 9 });
    expect(res.status).toBe(422);
    expect(res.body.errors.salary_structure_id).toBe('This salary structure no longer exists. Reload the list and choose again.');
    expect(contracts.create).not.toHaveBeenCalled();
  });

  it('refuses an inactive structure for a new contract', async () => {
    structures.findById.mockResolvedValue({ ...ACTIVE, is_active: false });
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: 2 });
    expect(res.status).toBe(422);
    expect(res.body.errors.salary_structure_id).toBe('"Standard Employee" is inactive. Choose an active structure.');
  });

  it('a contract that already has an inactive structure may keep it, but cannot switch to another inactive one', async () => {
    structures.findById.mockResolvedValue({ ...ACTIVE, is_active: false });
    contracts.findById.mockResolvedValue({ id: 5, salary_structure_id: 2 } as never);
    const agent = await signedIn();
    expect((await agent.put('/api/contracts/5').send({ ...CONTRACT, salary_structure_id: 2 })).status).toBe(200);
    expect((await agent.put('/api/contracts/5').send({ ...CONTRACT, salary_structure_id: 3 })).status).toBe(422);
  });
});

describe('/api/payroll/salary-structures/options', () => {
  it('is readable by someone who may create or edit contracts, or view structures, and by nobody else', async () => {
    expect((await (await signedIn('payroll.contract.edit')).get('/api/payroll/salary-structures/options')).body.data).toEqual([{ id: 2, name: 'Standard Employee', is_active: true, pay_type: 'monthly' }]);
    expect((await (await signedIn('payroll.contract.create')).get('/api/payroll/salary-structures/options')).status).toBe(200);
    expect((await (await signedIn('payroll.salary_structure.view')).get('/api/payroll/salary-structures/options')).status).toBe(200);
    expect((await (await signedIn('payroll.contract.view')).get('/api/payroll/salary-structures/options')).status).toBe(403);
  });
});
