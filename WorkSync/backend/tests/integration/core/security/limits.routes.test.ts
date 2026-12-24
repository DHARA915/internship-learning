import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { adminUser } from '../../../fixtures/users.js';

// One proxy (this test) in front of the server: it writes the visitor's address in X-Forwarded-For, as a hosting service does.
vi.hoisted(() => { process.env.TRUST_PROXY = 'loopback, uniquelocal'; });
// Checking a real password takes about half a second on purpose; here only how often it is tried matters.
vi.mock('bcryptjs', () => ({ default: { compare: async (password: string) => password === 'admin', hash: async () => 'hash', hashSync: () => 'hash' } }));
vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());

const users = vi.mocked(userRepository);
const app = createApp();
const signIn = (address: string, username: string, password: string) => request(app).post('/api/auth/login').set('X-Forwarded-For', address).send({ username, password });
const statuses = async (count: number, send: () => PromiseLike<{ status: number }>) => { const seen: number[] = []; for (let index = 0; index < count; index++) seen.push((await send()).status); return seen; };

beforeEach(() => {
  users.findByLogin.mockImplementation(async (login) => (login === 'hannah' ? adminUser({ username: 'hannah' }) : undefined));
  users.findById.mockImplementation(async (id) => adminUser({ id }));
});

describe('the sign-in limit', () => {
  it("one person's wrong passwords stop only the username they tried: everyone else at the same address still signs in", async () => {
    const office = '203.0.113.10';
    expect(await statuses(10, () => signIn(office, 'admin', 'wrong'))).toEqual(Array(10).fill(401));
    expect((await signIn(office, 'Admin ', 'wrong')).status).toBe(429);
    expect((await signIn(office, 'hannah', 'admin')).status).toBe(200);
    expect((await signIn('203.0.113.11', 'admin', 'wrong')).status).toBe(401);
  });

  it('a script trying many usernames is stopped for its own address, for a minute', async () => {
    const script = '203.0.113.20';
    let attempt = 0;
    expect(await statuses(30, () => signIn(script, `guess${attempt++}`, 'wrong'))).toEqual(Array(30).fill(401));
    const stopped = await signIn(script, 'another', 'wrong');
    expect(stopped.status).toBe(429);
    expect(stopped.headers.ratelimit).toMatch(/t=([1-9]|[1-5]\d|60)$/);
    expect((await signIn('203.0.113.21', 'hannah', 'admin')).status).toBe(200);
  });

  it('an address the visitor writes in themselves does not count: only what the proxy added', async () => {
    let attempt = 0;
    const seen = await statuses(11, () => signIn(`198.51.100.${attempt++}, 203.0.113.30, 10.0.0.5`, 'admin', 'wrong'));
    expect(seen).toEqual([...Array(10).fill(401), 429]);
  });
});

describe('the general limit', () => {
  it('is counted per signed-in person, so colleagues behind one address do not use up each other’s, and the health check is never refused', async () => {
    const office = '203.0.113.40';
    const cookieOf = async (id: number) => { users.findByLogin.mockResolvedValue(adminUser({ id })); return String((await signIn(office, `user${id}`, 'admin')).headers['set-cookie']).split(';')[0]!; };
    const [first, second] = [await cookieOf(101), await cookieOf(102)];
    const me = (cookie: string) => request(app).get('/api/auth/me').set('X-Forwarded-For', office).set('Cookie', cookie);
    const answers = await Promise.all(Array.from({ length: 301 }, () => me(first)));
    expect(answers.filter((answer) => answer.status === 429)).toHaveLength(1);
    expect((await me(second)).status).toBe(200);
    const visitors = await Promise.all(Array.from({ length: 310 }, () => request(app).get('/api/auth/me').set('X-Forwarded-For', office)));
    expect(visitors.some((answer) => answer.status === 429)).toBe(true);
    expect((await request(app).get('/api/health').set('X-Forwarded-For', office)).status).toBe(200);
  });
});
