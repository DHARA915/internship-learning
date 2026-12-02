import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { userRepository } from '../../src/repositories/user.repository.js';
import { contractRepository } from '../../src/repositories/contract.repository.js';
import { employeeRepository } from '../../src/repositories/employee.repository.js';
import { adminUser } from '../fixtures/users.js';

vi.mock('../../src/repositories/user.repository.js', () => ({
  userRepository: { findByUsername: vi.fn(), findById: vi.fn(), touchLastLogin: vi.fn() },
}));
vi.mock('../../src/repositories/contract.repository.js', () => ({
  contractRepository: { findById: vi.fn(), currentForEmployee: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), getDocument: vi.fn(), setDocument: vi.fn() },
}));
vi.mock('../../src/repositories/employee.repository.js', () => ({ employeeRepository: { exists: vi.fn() } }));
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
    users.findByUsername.mockResolvedValue(adminUser());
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
});
