import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';

const user = { name: 'Test User', email: 'test@example.com', password: 'Passw0rd1' };

beforeEach(async () => {
  // CASCADE: reservations reference users
  await pool.query('TRUNCATE users CASCADE');
});

afterAll(async () => {
  await pool.end();
  redis?.disconnect();
});

describe('POST /api/auth/register', () => {
  it('creates a user and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'test@example.com', role: 'user' });
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.body.accessToken).toBeTruthy();
  });

  it('ignores a role sent by the client', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...user, role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  it('rejects a duplicate email, case-insensitively', async () => {
    await request(app).post('/api/auth/register').send(user);
    const res = await request(app).post('/api/auth/register').send({ ...user, email: 'TEST@example.com' });
    expect(res.status).toBe(409);
  });

  it('allows exactly one of two simultaneous sign-ups with the same email', async () => {
    const results = await Promise.all([
      request(app).post('/api/auth/register').send(user),
      request(app).post('/api/auth/register').send(user),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM users');
    expect(rows[0].n).toBe(1);
  });

  it('validates the body', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/auth/login + GET /api/auth/me', () => {
  it('logs in and reads the profile with the token', async () => {
    await request(app).post('/api/auth/register').send(user);
    const login = await request(app).post('/api/auth/login').send({ email: 'TEST@example.com', password: user.password });
    expect(login.status).toBe(200);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('test@example.com');
  });

  it('gives the same 401 for wrong password and unknown email', async () => {
    await request(app).post('/api/auth/register').send(user);
    const wrong = await request(app).post('/api/auth/login').send({ email: user.email, password: 'nope' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('rejects /me without or with a bad token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi')).status).toBe(401);
  });

  it('blocks a disabled account', async () => {
    await request(app).post('/api/auth/register').send(user);
    await pool.query('UPDATE users SET is_active = false');
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(403);
  });
});

describe('GET /health', () => {
  it('reports postgres and redis', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    // Redis is optional: "connected" when REDIS_URL is set, "not configured" when it is empty
    expect(res.body.services).toEqual({ postgres: 'connected', redis: redis ? 'connected' : 'not configured' });
  });
});
