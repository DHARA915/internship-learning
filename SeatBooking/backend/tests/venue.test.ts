import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';
import { signAccessToken } from '../src/utils/jwt.js';

// authenticate only verifies the JWT, so tokens can be signed directly
const admin = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'admin' })}` };
const user = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'user' })}` };

const venue = { name: 'PVR Icon', city: 'Mumbai', address: 'Andheri West', imageUrl: 'https://example.com/pvr.jpg' };
const create = (body: object = venue) => request(app).post('/api/venues').set(admin).send(body);

beforeEach(async () => {
  // CASCADE: seat_maps (and their seats) reference venues
  await pool.query('TRUNCATE venues CASCADE');
});

afterAll(async () => {
  await pool.end();
  redis?.disconnect();
});

describe('access control', () => {
  it('401 without a token', async () => {
    expect((await request(app).get('/api/venues')).status).toBe(401);
  });

  it('403 for a normal user on every endpoint', async () => {
    const id = randomUUID();
    const calls = [
      request(app).get('/api/venues').set(user),
      request(app).post('/api/venues').set(user).send(venue),
      request(app).get(`/api/venues/${id}`).set(user),
      request(app).patch(`/api/venues/${id}`).set(user).send({ name: 'X Y' }),
      request(app).delete(`/api/venues/${id}`).set(user),
    ];
    for (const res of await Promise.all(calls)) expect(res.status).toBe(403);
  });
});

describe('POST /api/venues', () => {
  it('creates a venue (camelCase response)', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    expect(res.body.venue).toMatchObject({ name: 'PVR Icon', city: 'Mumbai', address: 'Andheri West', imageUrl: 'https://example.com/pvr.jpg' });
    expect(res.body.venue.id).toBeTruthy();
  });

  it('trims input and turns empty optional fields into null', async () => {
    const res = await create({ name: '  Blue Frog  ', city: ' Pune ', address: '', imageUrl: '' });
    expect(res.status).toBe(201);
    expect(res.body.venue).toMatchObject({ name: 'Blue Frog', city: 'Pune', address: null, imageUrl: null });
  });

  it('validates the body with per-field details', async () => {
    const res = await create({ name: 'A', city: '', imageUrl: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details.map((d: { field: string }) => d.field).sort()).toEqual(['city', 'imageUrl', 'name']);
  });

  it('rejects javascript: image URLs', async () => {
    expect((await create({ ...venue, imageUrl: 'javascript:alert(1)' })).status).toBe(400);
  });

  it('409 for the same name in the same city, ignoring case', async () => {
    await create();
    const res = await create({ ...venue, name: 'pvr icon', city: 'MUMBAI' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/);
  });

  it('allows the same name in another city', async () => {
    await create();
    expect((await create({ ...venue, city: 'Delhi' })).status).toBe(201);
  });

  it('two simultaneous identical creates: exactly one wins', async () => {
    const results = await Promise.all([create(), create()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM venues');
    expect(rows[0].n).toBe(1);
  });
});

describe('GET /api/venues', () => {
  it('lists venues sorted by name', async () => {
    await create({ name: 'Zeta Hall', city: 'Mumbai' });
    await create({ name: 'alpha Arena', city: 'Mumbai' });
    const res = await request(app).get('/api/venues').set(admin);
    expect(res.status).toBe(200);
    expect(res.body.venues.map((v: { name: string }) => v.name)).toEqual(['alpha Arena', 'Zeta Hall']);
  });

  it('gets one venue; 404 unknown; 400 for a bad id', async () => {
    const { body } = await create();
    expect((await request(app).get(`/api/venues/${body.venue.id}`).set(admin)).body.venue.name).toBe('PVR Icon');
    expect((await request(app).get(`/api/venues/${randomUUID()}`).set(admin)).status).toBe(404);
    expect((await request(app).get('/api/venues/not-a-uuid').set(admin)).status).toBe(400);
  });
});

describe('PATCH /api/venues/:id', () => {
  it('updates only the sent fields and bumps updatedAt', async () => {
    const { body } = await create();
    await new Promise((r) => setTimeout(r, 15));
    const res = await request(app).patch(`/api/venues/${body.venue.id}`).set(admin).send({ city: 'Thane' });
    expect(res.status).toBe(200);
    expect(res.body.venue).toMatchObject({ name: 'PVR Icon', city: 'Thane', address: 'Andheri West' });
    expect(new Date(res.body.venue.updatedAt).getTime()).toBeGreaterThan(new Date(body.venue.updatedAt).getTime());
  });

  it('can clear an optional field with an empty string', async () => {
    const { body } = await create();
    const res = await request(app).patch(`/api/venues/${body.venue.id}`).set(admin).send({ address: '' });
    expect(res.body.venue.address).toBeNull();
  });

  it('400 for an empty body, 404 for an unknown id, 409 when it collides with another venue', async () => {
    const a = (await create()).body.venue;
    const b = (await create({ name: 'Other', city: 'Mumbai' })).body.venue;
    expect((await request(app).patch(`/api/venues/${a.id}`).set(admin).send({})).status).toBe(400);
    expect((await request(app).patch(`/api/venues/${randomUUID()}`).set(admin).send({ name: 'Nope' })).status).toBe(404);
    expect((await request(app).patch(`/api/venues/${b.id}`).set(admin).send({ name: 'PVR Icon' })).status).toBe(409);
  });
});

describe('DELETE /api/venues/:id', () => {
  it('204 then 404', async () => {
    const { body } = await create();
    expect((await request(app).delete(`/api/venues/${body.venue.id}`).set(admin)).status).toBe(204);
    expect((await request(app).delete(`/api/venues/${body.venue.id}`).set(admin)).status).toBe(404);
  });
});
