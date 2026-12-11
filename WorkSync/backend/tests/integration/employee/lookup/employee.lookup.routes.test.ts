import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { lookupRepository } from '../../../../src/repositories/employee/employee.lookup.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.lookup.repository.js', () => ({
  lookupRepository: { employeeLookups: vi.fn(), create: vi.fn(), existsIn: vi.fn() },
}));
const users = vi.mocked(userRepository);
const repo = vi.mocked(lookupRepository);

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('POST /api/lookups/:type ("Create New …")', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
  });

  it('creates a work type', async () => {
    repo.create.mockResolvedValue({ id: 9, name: 'WFH' });
    const res = await (await signedIn()).post('/api/lookups/work-types').send({ name: '  WFH ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 9, name: 'WFH' });
    expect(repo.create).toHaveBeenCalledWith('work_types', { name: 'WFH' });
  });

  it('requires a name', async () => {
    const res = await (await signedIn()).post('/api/lookups/shifts').send({ name: ' ' });
    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({ name: 'Name is required' });
  });

  it('needs a department for a job position', async () => {
    const res = await (await signedIn()).post('/api/lookups/job-positions').send({ name: 'Architect' });
    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({ parent_id: 'Department is required' });
    repo.existsIn.mockResolvedValue(true);
    repo.create.mockResolvedValue({ id: 30, name: 'Architect', department_id: 1 });
    const response = await (await signedIn()).post('/api/lookups/job-positions').send({ name: 'Architect', parent_id: 1 });
    expect(response.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith('job_positions', { name: 'Architect', department_id: 1 });
  });

  it('reports duplicates and unknown lists', async () => {
    repo.create.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));
    const dup = await (await signedIn()).post('/api/lookups/departments').send({ name: 'Engineering' });
    expect(dup.status).toBe(409);
    expect(dup.body.errors).toEqual({ name: 'This department already exists' });
    expect((await (await signedIn()).post('/api/lookups/users').send({ name: 'x' })).status).toBe(404);
  });

  it('requires a session', async () => {
    expect((await request(createApp()).post('/api/lookups/shifts').send({ name: 'x' })).status).toBe(401);
  });
});
