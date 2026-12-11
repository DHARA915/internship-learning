import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { contractRepository } from '../../../../src/repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.contract.repository.js', () => ({
  contractRepository: {
    findById: vi.fn(), currentForEmployee: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), getDocument: vi.fn(), setDocument: vi.fn(),
    list: vi.fn(), listIds: vi.fn(), exportRows: vi.fn(), setStatus: vi.fn(), employeeIds: vi.fn(async (ids: number[]) => ids.map(() => 1)),
  },
}));
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({ employeeRepository: { exists: vi.fn() } }));
const users = vi.mocked(userRepository);
const repo = vi.mocked(contractRepository);
const employees = vi.mocked(employeeRepository);

const CONTRACT = {
  contract_name: 'Daniel Nguyen — Standard', employee_id: 3, contract_status: 'active', contract_start_date: '2024-01-01',
  wage_type: 'monthly', pay_frequency: 'monthly', wage: 6500, daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'calendar_days',
};

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('/api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
    employees.exists.mockResolvedValue(true);
  });

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/contracts/1')).status).toBe(401);
  });

  it('returns the current contract of an employee (salary block)', async () => {
    repo.currentForEmployee.mockResolvedValue({ id: 5, contract_name: 'x', contract_status: 'active', wage: 6500, monthly_ctc: null, hourly_wage: null });
    const res = await (await signedIn()).get('/api/contracts/current?employee_id=3');
    expect(res.status).toBe(200);
    expect(res.body.contract.wage).toBe(6500);
    expect(repo.currentForEmployee).toHaveBeenCalledWith(3);
  });

  it('creates a contract with defaults filled in', async () => {
    repo.create.mockResolvedValue(5);
    repo.findById.mockResolvedValue({ id: 5 } as never);
    const res = await (await signedIn()).post('/api/contracts').send({ ...CONTRACT, hourly_wage: '', note: '  ' });
    expect(res.status).toBe(201);
    const saved = repo.create.mock.calls[0]![0];
    expect(saved).toMatchObject({ wage: 6500, hourly_wage: null, note: null, deduct_leave_from_basic_pay: true, deduction_for_one_leave_amount: 0 });
  });

  it('validates required fields, options and dates', async () => {
    const res = await (await signedIn()).post('/api/contracts').send({
      ...CONTRACT, contract_name: ' ', wage: null, wage_type: 'yearly', contract_end_date: '2023-12-31', filing_status: 'Nope',
    });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['contract_name', 'wage', 'wage_type', 'filing_status']));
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
    repo.findById.mockResolvedValue({ id: 5, contract_status: 'expired' } as never);
    const agent = await signedIn();
    const response = await agent.patch('/api/contracts/5/status').send({ contract_status: 'expired' });
    expect(response.status).toBe(200);
    expect(repo.setStatus).toHaveBeenCalledWith(5, 'expired');
    expect((await agent.patch('/api/contracts/5/status').send({ contract_status: 'gone' })).status).toBe(422);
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
});
