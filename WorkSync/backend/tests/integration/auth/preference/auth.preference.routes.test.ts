import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { preferenceRepository } from '../../../../src/repositories/auth/auth.preference.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/auth/auth.preference.repository.js', () => ({
  preferenceRepository: { list: vi.fn(), count: vi.fn(async () => 0), exists: vi.fn(async () => false), save: vi.fn(), remove: vi.fn() },
}));

const users = vi.mocked(userRepository);
const repo = vi.mocked(preferenceRepository);

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('/api/preferences', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
  });

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/preferences')).status).toBe(401);
    expect((await request(createApp()).put('/api/preferences/employee.listColumns').send({ value: {} })).status).toBe(401);
  });

  it("lists and saves only the signed-in user's own choices", async () => {
    const agent = await signedIn();
    const id = adminUser().id;
    repo.list.mockResolvedValue({ 'employee.listColumns': { visibleColumns: ['email'], columnOrder: [] } });
    const list = await agent.get('/api/preferences');
    expect(list.status).toBe(200);
    expect(list.body['employee.listColumns'].visibleColumns).toEqual(['email']);
    expect(repo.list).toHaveBeenCalledWith(id);

    const value = { visibleColumns: ['phone', 'email'], columnOrder: ['phone', 'email'] };
    expect((await agent.put('/api/preferences/employee.listColumns').send({ value })).status).toBe(204);
    expect(repo.save).toHaveBeenCalledWith(id, 'employee.listColumns', value);

    expect((await agent.delete('/api/preferences/employee.listColumns')).status).toBe(204);
    expect(repo.remove).toHaveBeenCalledWith(id, 'employee.listColumns');
  });

  it('refuses bad keys, missing or large values, and too many keys', async () => {
    const agent = await signedIn();
    expect((await agent.put('/api/preferences/Bad%20Key!').send({ value: 1 })).status).toBe(422);
    expect((await agent.put('/api/preferences/employee.listColumns').send({})).status).toBe(422);
    expect((await agent.put('/api/preferences/employee.listColumns').send({ value: 'x'.repeat(5000) })).status).toBe(422);
    repo.count.mockResolvedValue(100);
    expect((await agent.put('/api/preferences/new.key').send({ value: 1 })).status).toBe(400);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
