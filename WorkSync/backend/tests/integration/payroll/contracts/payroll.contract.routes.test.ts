import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { contractRepository } from '../../../../src/repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { salaryStructureRepository } from '../../../../src/repositories/payroll/payroll.salaryStructure.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.contract.repository.js', () => ({
  contractRepository: {
    findById: vi.fn(), currentForEmployee: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), getDocument: vi.fn(), setDocument: vi.fn(),
    joiningDate: vi.fn(async () => null), overlapping: vi.fn(async () => []), workDefaults: vi.fn(),
    list: vi.fn(), listIds: vi.fn(), exportRows: vi.fn(), setStatus: vi.fn(), employeeIds: vi.fn(async (ids: number[]) => ids.map(() => 1)),
  },
}));
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({ employeeRepository: { exists: vi.fn() } }));
vi.mock('../../../../src/repositories/payroll/payroll.salaryStructure.repository.js', () => ({ salaryStructureRepository: { findById: vi.fn(), lines: vi.fn() } }));
const users = vi.mocked(userRepository);
const repo = vi.mocked(contractRepository);
const employees = vi.mocked(employeeRepository);
const structures = vi.mocked(salaryStructureRepository);
const MONTHLY_STRUCTURE = { id: 2, name: 'Standard', description: null, pay_type: 'monthly' as const, is_active: true, created_at: '', updated_at: '' };

const CONTRACT = {
  contract_name: 'Daniel Nguyen — Standard', employee_id: 3, contract_status: 'active', contract_start_date: '2024-01-01',
  wage_type: 'monthly', pay_frequency: 'monthly', annual_basic: 156000, salary_structure_id: 2, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'calendar_days',
  department_id: 1, job_position_id: 2,
};

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('/api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.workDefaults.mockResolvedValue({ department_id: 1, job_position_id: 2, job_role_id: null, department: 'Sales', job_position: 'Rep', job_role: null, date_joining: '2024-01-01', is_full_time: true });
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
    employees.exists.mockResolvedValue(true);
    structures.findById.mockResolvedValue(MONTHLY_STRUCTURE);
    structures.lines.mockResolvedValue([]);
  });

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/contracts/1')).status).toBe(401);
  });

  it('returns the current contract of an employee (salary block)', async () => {
    repo.currentForEmployee.mockResolvedValue({ id: 5, contract_name: 'x', contract_status: 'active', wage: 13000, annual_basic: 156000, hourly_wage: null, contract_start_date: '2026-01-01', contract_end_date: null });
    const res = await (await signedIn()).get('/api/contracts/current?employee_id=3');
    expect(res.status).toBe(200);
    expect(res.body.contract.annual_basic).toBe(156000);
    expect(repo.currentForEmployee).toHaveBeenCalledWith(3);
  });

  it('creates a contract with defaults filled in: the monthly basic is the annual basic ÷ 12', async () => {
    repo.create.mockResolvedValue(5);
    repo.findById.mockResolvedValue({ id: 5 } as never);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, hourly_wage: '', note: '  ' });
    expect(res.status).toBe(201);
    const saved = repo.create.mock.calls[0]![0];
    expect(saved).toMatchObject({ wage: 13000, annual_basic: 156000, salary_structure_id: 2, hourly_wage: null, note: null, deduct_leave_from_basic_pay: true, deduction_for_one_leave_amount: 0 });
  });

  it('validates required fields, options and dates', async () => {
    const res = await (await signedIn()).post('/api/contracts').send({
      ...CONTRACT, contract_name: ' ', wage_type: 'daily', contract_end_date: '2023-12-31',
    });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['contract_name', 'wage_type']));
    const noBasic = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, annual_basic: null });
    expect(noBasic.body.errors.annual_basic).toMatch(/annual basic salary/);
    const noStructure = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, salary_structure_id: null });
    expect(noStructure.body.errors.salary_structure_id).toMatch(/Choose the salary structure/);
    const dates = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, contract_end_date: '2023-12-31' });
    expect(dates.body.errors.contract_end_date).toMatch(/before the start date/);
  });

  it('rejects an unknown employee and a missing contract', async () => {
    employees.exists.mockResolvedValue(false);
    const agent = await signedIn();
    expect((await agent.post('/api/contracts').send(CONTRACT)).body.errors).toEqual({ employee_id: 'Employee not found' });
    employees.exists.mockResolvedValue(true);
    repo.update.mockResolvedValue(false);
    expect((await agent.put('/api/contracts/99').send(CONTRACT)).status).toBe(404);
  });

  it('allows only one active contract per employee', async () => {
    repo.create.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505', constraint: 'employee_contracts_one_active' }));
    const res = await (await signedIn()).post('/api/contracts').send(CONTRACT);
    expect(res.status).toBe(409);
    expect(res.body.errors.contract_status).toMatch(/active contract/i);
  });

  it('rejects a document that is not a PDF or image', async () => {
    repo.getDocument.mockResolvedValue(null);
    const res = await (await signedIn()).post('/api/contracts/5/document').attach('document', Buffer.from('MZ fake exe'), { filename: 'x.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(422);
    expect(res.body.errors.document).toMatch(/PDF/);
  });

  it('lists with search, multi-status, ranges and sort', async () => {
    repo.list.mockResolvedValue({ rows: [], total: 0 });
    const res = await (await signedIn()).get('/api/contracts?search=dan&contract_status=draft,active&wage_min=1000&wage_max=9000&start_from=2024-01-01&sort=wage&order=asc&department_id=2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], total: 0, page: 1, per_page: 20 });
    expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({
      search: 'dan', contract_status: ['draft', 'active'], wage_min: 1000, wage_max: 9000, start_from: '2024-01-01', sort: 'wage', order: 'asc', department_id: 2,
    }), { scope: 'all', employeeId: null });
  });

  it('rejects bad filter values', async () => {
    const agent = await signedIn();
    expect((await agent.get('/api/contracts?contract_status=draft,nope')).status).toBe(422);
    expect((await agent.get('/api/contracts?sort=password')).status).toBe(422);
  });

  it('changes the status inline and blocks a second active contract', async () => {
    repo.setStatus.mockResolvedValue(true);
    repo.findById.mockResolvedValue({ id: 5, employee_id: 3, contract_status: 'expired', contract_start_date: '2024-01-01', contract_end_date: '2025-01-01' } as never);
    const agent = await signedIn();
    const response = await agent.patch('/api/contracts/5/status').send({ contract_status: 'expired' });
    expect(response.status).toBe(200);
    expect(repo.setStatus).toHaveBeenCalledWith(5, 'expired');
    expect((await agent.patch('/api/contracts/5/status').send({ contract_status: 'gone' })).status).toBe(422);
    repo.overlapping.mockResolvedValueOnce([{ id: 9, contract_name: 'Other', contract_start_date: '2024-06-01', contract_end_date: null } as never]);
    expect((await agent.patch('/api/contracts/5/status').send({ contract_status: 'active' })).body.errors.contract_status).toMatch(/shares a month with "Other"/);
    repo.findById.mockResolvedValueOnce({ id: 5, employee_id: 3, contract_status: 'active', contract_start_date: '2024-01-01', contract_end_date: null } as never);
    expect((await agent.patch('/api/contracts/5/status').send({ contract_status: 'terminated' })).body.errors.contract_end_date).toMatch(/end date/);
    repo.setStatus.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505', constraint: 'employee_contracts_one_active' }));
    expect((await agent.patch('/api/contracts/5/status').send({ contract_status: 'active' })).status).toBe(409);
  });

  it('deletes one or many contracts', async () => {
    repo.remove.mockResolvedValue({ deleted: 2, documents: [] });
    const agent = await signedIn();
    expect((await agent.post('/api/contracts/bulk-delete').send({ ids: [1, 2] })).body).toEqual({ deleted: 2 });
    expect(repo.remove).toHaveBeenCalledWith([1, 2]);
    repo.remove.mockResolvedValue({ deleted: 0, documents: [] });
    expect((await agent.delete('/api/contracts/99')).status).toBe(404);
  });

  it('exports CSV with formulas neutralised', async () => {
    repo.exportRows.mockResolvedValue([{ contract_name: '=HYPERLINK("x")', employee_name: 'Dan', wage_type: 'monthly', contract_status: 'active', wage: 10 } as never]);
    const res = await (await signedIn()).get('/api/contracts/export?ids=1,2');
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toContain(`"'=HYPERLINK(""x"")"`);
    expect(res.text).toContain('Monthly');
    expect(repo.exportRows).toHaveBeenCalledWith(expect.anything(), { scope: 'all', employeeId: null }, [1, 2]);
  });

  it('rejects an employee with no department or job position, a start before joining and an overlap', async () => {
    const agent = await signedIn();
    repo.workDefaults.mockResolvedValueOnce({ ...({ department_id: 1, job_position_id: 2, job_role_id: null, department: 'Sales', job_position: 'Rep', job_role: null, date_joining: '2024-01-01', is_full_time: true } as never as object), department_id: null } as never);
    const missing = await agent.post('/api/contracts').send(CONTRACT);
    expect(missing.status).toBe(422);
    expect(missing.body.errors.employee_id).toMatch(/no department or job position/);
    expect(repo.create).not.toHaveBeenCalled();

    repo.joiningDate.mockResolvedValueOnce('2025-01-01');
    repo.overlapping.mockResolvedValueOnce([{ id: 9, contract_name: 'Other', contract_start_date: '2024-01-01', contract_end_date: null } as never]);
    const res = await agent.post('/api/contracts').send(CONTRACT);
    expect(res.status).toBe(422);
    expect(res.body.errors.contract_start_date).toMatch(/before the employee joined on 2025-01-01/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('applies the loss-of-pay and amount rules', async () => {
    const agent = await signedIn();
    const hourly = await agent.post('/api/contracts').send({ ...CONTRACT, wage_type: 'hourly', salary_structure_id: null });
    expect(hourly.body.errors.hourly_wage).toBeDefined();
    // Loss of pay is worked from the basic or from the gross; "monthly CTC" no longer exists.
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, daily_leave_amount_base: 'gross_pay', calculate_daily_leave_amount: true })).status).not.toBe(422);
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, daily_leave_amount_base: 'monthly_ctc' })).body.errors.daily_leave_amount_base).toBeDefined();
    const fixed = await agent.post('/api/contracts').send({ ...CONTRACT, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 0 });
    expect(fixed.body.errors.deduction_for_one_leave_amount).toBeDefined();
    const tooMuch = await agent.post('/api/contracts').send({ ...CONTRACT, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 20000 });
    expect(tooMuch.body.errors.deduction_for_one_leave_amount).toMatch(/monthly basic salary/);
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, annual_basic: 0 })).body.errors.annual_basic).toBeDefined();
  });

  it('a contract has no shift or work type any more: they are the employee\'s, read day by day, so a sent one is ignored', async () => {
    repo.create.mockReset().mockResolvedValue(5);
    repo.overlapping.mockReset().mockResolvedValue([]);
    repo.joiningDate.mockReset().mockResolvedValue(null);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, contract_status: 'draft', shift_id: 3, work_type_id: 4 });
    expect(res.status).toBe(201);
    expect(repo.create.mock.calls.at(-1)?.[0]).not.toHaveProperty('shift_id');
    expect(repo.create.mock.calls.at(-1)?.[0]).not.toHaveProperty('work_type_id');
    // The department, job position and role are read from the employee, never taken from the request.
    const typed = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, contract_status: 'draft', department_id: 9, job_position_id: 9 });
    expect(typed.status).toBe(201);
    expect(repo.create.mock.calls.at(-1)?.[0]).toMatchObject({ department_id: 1, job_position_id: 2, job_role_id: null });
  });

  it('returns the work information that pre-fills a contract', async () => {
    repo.workDefaults.mockResolvedValue({ department_id: 1, job_position_id: 2, job_role_id: null, department: 'Sales', job_position: 'Rep', job_role: null, date_joining: '2024-01-01', is_full_time: true });
    const res = await (await signedIn()).get('/api/contracts/employee-defaults?employee_id=3');
    expect(res.status).toBe(200);
    expect(res.body.defaults).toMatchObject({ department_id: 1, job_position_id: 2, department: 'Sales', job_position: 'Rep' });
    expect(res.body.defaults.shift_id).toBeUndefined();
  });

  it('stores an hourly contract by its hourly wage, with no CTC or loss-of-pay settings, paid monthly', async () => {
    repo.create.mockResolvedValue(6);
    repo.findById.mockResolvedValue({ id: 6 } as never);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, wage_type: 'hourly', salary_structure_id: null, hourly_wage: 25, annual_basic: 900000, deduct_leave_from_basic_pay: true });
    expect(res.status).toBe(201);
    expect(repo.create.mock.calls[0]![0]).toMatchObject({
      wage_type: 'hourly', wage: 25, hourly_wage: 25, annual_basic: null, pay_frequency: 'monthly',
      deduct_leave_from_basic_pay: false, calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 0,
    });
  });

  it('an hourly contract needs its hourly wage, and does not ask for an annual basic', async () => {
    const agent = await signedIn();
    const res = await agent.post('/api/contracts').send({ ...CONTRACT, wage_type: 'hourly', salary_structure_id: null, hourly_wage: null });
    expect(res.body.errors.hourly_wage).toMatch(/hourly wage/);
    expect(res.body.errors.annual_basic).toBeUndefined();
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, wage_type: 'hourly', salary_structure_id: null, hourly_wage: 0 })).body.errors.hourly_wage).toBeDefined();
  });

  it('only Monthly and Hourly exist: Daily is refused, and there is no pay frequency to send', async () => {
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, wage_type: 'daily', pay_frequency: 'weekly' });
    expect(res.body.errors.wage_type).toBeDefined();
    repo.create.mockResolvedValue(7);
    repo.findById.mockResolvedValue({ id: 7 } as never);
    await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, pay_frequency: 'weekly' });
    expect(repo.create.mock.calls.at(-1)![0]).toMatchObject({ pay_frequency: 'monthly' });
  });

  it('a contract may start and end on any day: the 9th of December to the 12th of February', async () => {
    repo.create.mockResolvedValue(8);
    repo.findById.mockResolvedValue({ id: 8 } as never);
    const response = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2026-12-09', contract_end_date: '2027-02-12' });
    expect(response.status).toBe(201);
    expect(repo.create.mock.calls.at(-1)![0]).toMatchObject({ contract_start_date: '2026-12-09', contract_end_date: '2027-02-12' });
  });

  it('still refuses an end date before the start date', async () => {
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2026-12-09', contract_end_date: '2026-12-08' });
    expect(res.body.errors.contract_end_date).toMatch(/before the start date/);
  });

  it('accepts an open-ended contract (renews every month) and a fixed term of whole months', async () => {
    repo.create.mockResolvedValue(8);
    repo.findById.mockResolvedValue({ id: 8 } as never);
    const agent = await signedIn();
    expect((await agent.post('/api/contracts').send(CONTRACT)).status).toBe(201);
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2027-01-01', contract_end_date: '2027-03-31' })).status).toBe(201);
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2028-02-01', contract_end_date: '2028-02-29' })).status).toBe(201); // a leap-year February
  });

  it('the contract starts on the joining date or later, never before it', async () => {
    const agent = await signedIn();
    repo.joiningDate.mockResolvedValue('2026-12-09');
    const early = await agent.post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2026-12-01' });
    expect(early.status).toBe(422);
    expect(early.body.errors.contract_start_date).toBe("The contract can't start before the employee joined on 2026-12-09. Start it on 2026-12-09 or later.");
    repo.create.mockResolvedValue(9);
    repo.findById.mockResolvedValue({ id: 9 } as never);
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2026-12-09' })).status).toBe(201);
    expect((await agent.post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2026-12-15' })).status).toBe(201);
    repo.joiningDate.mockResolvedValue(null);
  });

  it('a month belongs to one contract: a clash in the same month is refused with the other contract named', async () => {
    repo.overlapping.mockResolvedValueOnce([{ id: 9, contract_name: 'Fixed term', contract_start_date: '2026-12-09', contract_end_date: '2027-02-12' } as never]);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, contract_start_date: '2027-02-20' });
    expect(res.status).toBe(422);
    expect(res.body.errors.contract_start_date).toMatch(/shares a month with "Fixed term" \(2026-12-09 to 2027-02-12\)/);
  });
});
