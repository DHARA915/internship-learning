import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
const repo = vi.mocked(userRepository);

describe('auth routes', () => {
  const app = createApp();
  beforeEach(() => {
    vi.clearAllMocks();
    repo.findByLogin.mockImplementation(async (url) => (url.toLowerCase() === 'admin' ? adminUser() : undefined));
    repo.findById.mockResolvedValue(adminUser());
  });

  it('POST /api/auth/login sets an httpOnly session cookie', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('admin');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/ws_session=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('rejects wrong credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid username or password');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('validates missing fields with 422', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({ username: 'Username is required', password: 'Password is required' });
  });

  it('GET /api/auth/me needs a session and returns the user with one', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    const response = await agent.get('/api/auth/me');
    expect(response.status).toBe(200);
    expect(response.body.user.fullName).toBe('Admin');
  });

  it('POST /api/auth/logout clears the session', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
