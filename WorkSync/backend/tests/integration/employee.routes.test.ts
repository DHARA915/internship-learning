import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { userRepository } from '../../src/repositories/user.repository.js';
import { employeeRepository } from '../../src/repositories/employee.repository.js';
import { adminUser } from '../fixtures/users.js';

vi.mock('../../src/repositories/user.repository.js', () => ({
  userRepository: { findByUsername: vi.fn(), findById: vi.fn(), touchLastLogin: vi.fn() },
}));
vi.mock('../../src/repositories/employee.repository.js', () => ({
  employeeRepository: { list: vi.fn(), listIds: vi.fn(), exportRows: vi.fn(), findById: vi.fn(), exists: vi.fn(), create: vi.fn(), update: vi.fn(), setActive: vi.fn(), remove: vi.fn() },
}));
const users = vi.mocked(userRepository);
const repo = vi.mocked(employeeRepository);

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('employee routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByUsername.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
  });

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/employees')).status).toBe(401);
  });

  it('lists with validated, defaulted query params', async () => {
    repo.list.mockResolvedValue({ rows: [], total: 0 });
    const res = await (await signedIn()).get('/api/employees?department_id=3&is_active=true&search=emily');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], total: 0, page: 1, per_page: 20 });
    expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({ department_id: 3, is_active: true, search: 'emily', sort: 'badge_id', order: 'asc' }));
  });

  it('rejects invalid query params with 422', async () => {
    const res = await (await signedIn()).get('/api/employees?per_page=500&sort=password');
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['per_page', 'sort']));
  });

  it('validates the create payload per step', async () => {
    const res = await (await signedIn()).post('/api/employees').send({ personal: { email: 'bad' }, bank: { bank_name: 'X' } });
    expect(res.status).toBe(422);
    expect(res.body.errors).toMatchObject({
      'personal.first_name': 'First name is required', 'personal.email': 'Enter a valid email address', 'bank.account_number': 'This field is required',
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('creates an employee and normalises empty values', async () => {
    repo.create.mockResolvedValue(7);
    repo.findById.mockResolvedValue({ employee: { id: 7 }, work: null, bank: null, tag_ids: [], summary: {} } as never);
    const res = await (await signedIn()).post('/api/employees').send({ personal: { first_name: ' Dhruv ', email: 'D@X.COM', badge_id: '' }, work: { department_id: '2', tag_ids: ['1'] } });
    expect(res.status).toBe(201);
    const input = repo.create.mock.calls[0]![0];
    expect(input.personal).toMatchObject({ first_name: 'Dhruv', email: 'd@x.com', badge_id: null });
    expect(input.work).toMatchObject({ department_id: 2, tag_ids: [1] });
    expect(input.bank).toBeUndefined();
  });

  it('blocks an employee reporting to themselves', async () => {
    repo.exists.mockResolvedValue({ id: 5 } as never);
    const res = await (await signedIn()).put('/api/employees/5').send({ personal: { first_name: 'A' }, work: { reporting_manager_id: 5 } });
    expect(res.status).toBe(422);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('maps a duplicate badge id to 409', async () => {
    repo.create.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505', constraint: 'employees_badge_id_unique' }));
    const res = await (await signedIn()).post('/api/employees').send({ personal: { first_name: 'A', badge_id: 'EMP0001' } });
    expect(res.status).toBe(409);
    expect(res.body.errors).toEqual({ 'personal.badge_id': 'Badge ID already exists' });
  });

  it('archives and deletes in bulk', async () => {
    repo.setActive.mockResolvedValue(2);
    repo.remove.mockResolvedValue(2);
    const agent = await signedIn();
    expect((await agent.post('/api/employees/archive').send({ ids: [1, 2], is_active: false })).body).toEqual({ updated: 2 });
    expect((await agent.post('/api/employees/bulk-delete').send({ ids: [1, 2] })).body).toEqual({ deleted: 2 });
    expect((await agent.post('/api/employees/bulk-delete').send({ ids: [] })).status).toBe(422);
  });

  it('returns 404 for an unknown employee', async () => {
    repo.findById.mockResolvedValue(null);
    expect((await (await signedIn()).get('/api/employees/999')).status).toBe(404);
  });
});
