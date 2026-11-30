import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { labelSeats, rowLetter } from '../src/utils/seatLabels.js';

const admin = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'admin' })}` };
const user = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'user' })}` };

type SeatIn = { row: number; col: number; category?: string };

/** Full rows x cols block of regular seats. */
const block = (rows: number, cols: number, category = 'regular'): SeatIn[] =>
  Array.from({ length: rows * cols }, (_, i) => ({ row: Math.floor(i / cols), col: i % cols, category }));

let venueId: string;
let otherVenueId: string;

const layout = (overrides: object = {}) => ({ venueId, name: 'Audi 1', stageLabel: 'Screen', rows: 3, cols: 4, seats: block(3, 4), ...overrides });
const create = (body: object = layout()) => request(app).post('/api/seat-maps').set(admin).send(body);
const seatCount = async (id: string) =>
  (await pool.query<{ n: number }>('SELECT count(*)::int AS n FROM seats WHERE seat_map_id = $1', [id])).rows[0]!.n;

beforeEach(async () => {
  await pool.query('TRUNCATE venues CASCADE');
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO venues (name, city) VALUES ('PVR Icon', 'Mumbai'), ('INOX', 'Pune') RETURNING id`,
  );
  [venueId, otherVenueId] = [rows[0]!.id, rows[1]!.id];
});

afterAll(async () => {
  await pool.end();
  redis?.disconnect();
});

describe('seat labels (utils/seatLabels)', () => {
  it('row letters go A..Z, AA..', () => {
    expect([0, 1, 25, 26, 27, 51, 52].map(rowLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA']);
  });

  it('skips empty rows (walkways) and numbers seats left to right across aisles', () => {
    const labels = labelSeats([
      { row: 2, col: 3 }, { row: 0, col: 0 }, { row: 0, col: 2 }, // row 0: aisle at col 1
      { row: 2, col: 0 }, // row 1 is empty
    ]).map((s) => s.label);
    expect(labels).toEqual(['A1', 'A2', 'B1', 'B2']);
  });
});

describe('access control', () => {
  it('401 without a token, 403 for a normal user on every endpoint', async () => {
    expect((await request(app).get('/api/seat-maps')).status).toBe(401);
    const id = randomUUID();
    const calls = [
      request(app).get('/api/seat-maps').set(user),
      request(app).post('/api/seat-maps').set(user).send(layout()),
      request(app).get(`/api/seat-maps/${id}`).set(user),
      request(app).put(`/api/seat-maps/${id}`).set(user).send(layout()),
      request(app).delete(`/api/seat-maps/${id}`).set(user),
    ];
    for (const res of await Promise.all(calls)) expect(res.status).toBe(403);
  });
});

describe('POST /api/seat-maps', () => {
  it('creates the map with all seats, labels computed by the server', async () => {
    const res = await create(layout({
      rows: 3, cols: 3,
      seats: [
        { row: 0, col: 0, category: 'vip' }, { row: 0, col: 2, category: 'vip' },
        { row: 2, col: 0 }, { row: 2, col: 1, category: 'accessible' }, { row: 2, col: 2 },
      ],
    }));
    expect(res.status).toBe(201);
    const m = res.body.seatMap;
    expect(m).toMatchObject({
      venueId, venueName: 'PVR Icon', venueCity: 'Mumbai', name: 'Audi 1', stageLabel: 'Screen', rows: 3, cols: 3, seatCount: 5,
      categoryCounts: { regular: 2, premium: 0, vip: 2, accessible: 1 },
    });
    expect(m.seats.map((s: { label: string }) => s.label)).toEqual(['A1', 'A2', 'B1', 'B2', 'B3']);
    expect(m.seats[3]).toMatchObject({ row: 2, col: 1, rowLabel: 'B', number: 2, category: 'accessible' });
  });

  it('defaults: category "regular", stage label "Screen"', async () => {
    const res = await create({ venueId, name: 'Hall', rows: 1, cols: 1, seats: [{ row: 0, col: 0 }] });
    expect(res.status).toBe(201);
    expect(res.body.seatMap.stageLabel).toBe('Screen');
    expect(res.body.seatMap.seats[0].category).toBe('regular');
  });

  it('handles the largest grid (30 x 40 = 1200 seats)', async () => {
    const res = await create(layout({ rows: 30, cols: 40, seats: block(30, 40) }));
    expect(res.status).toBe(201);
    expect(res.body.seatMap.seatCount).toBe(1200);
    expect(res.body.seatMap.seats.at(-1).label).toBe('AD40');
  });

  it.each([
    ['no seats', { seats: [] }, 'seats'],
    ['seat outside the grid', { rows: 2, cols: 2, seats: [{ row: 2, col: 0 }] }, 'seats.0'],
    ['two seats on one cell', { seats: [{ row: 0, col: 0 }, { row: 0, col: 0 }] }, 'seats.1'],
    ['unknown category', { seats: [{ row: 0, col: 0, category: 'gold' }] }, 'seats.0.category'],
    ['too many rows', { rows: 31 }, 'rows'],
    ['too many columns', { cols: 41 }, 'cols'],
    ['short name', { name: 'A' }, 'name'],
    ['missing venue', { venueId: undefined }, 'venueId'],
  ])('400 for %s', async (_case, overrides, field) => {
    const res = await create(layout(overrides));
    expect(res.status).toBe(400);
    expect(res.body.details.map((d: { field: string }) => d.field)).toContain(field);
  });

  it('400 on venueId when the venue does not exist', async () => {
    const res = await create(layout({ venueId: randomUUID() }));
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual([{ field: 'venueId', message: 'Venue not found' }]);
  });

  it('409 for a duplicate name in the same venue (ignoring case), fine in another venue', async () => {
    await create();
    expect((await create(layout({ name: 'AUDI 1' }))).status).toBe(409);
    expect((await create(layout({ venueId: otherVenueId }))).status).toBe(201);
  });

  it('two simultaneous identical creates: exactly one wins, no orphan seats', async () => {
    const results = await Promise.all([create(), create()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const { rows } = await pool.query<{ maps: number; seats: number }>(
      'SELECT (SELECT count(*) FROM seat_maps)::int AS maps, (SELECT count(*) FROM seats)::int AS seats',
    );
    expect(rows[0]).toEqual({ maps: 1, seats: 12 });
  });
});

describe('GET /api/seat-maps', () => {
  it('lists summaries (no seats) and filters by venue', async () => {
    await create(layout({ name: 'Audi 2' }));
    await create(layout({ name: 'Audi 1', seats: block(2, 4, 'premium') }));
    await create(layout({ venueId: otherVenueId, name: 'Screen X' }));

    const all = await request(app).get('/api/seat-maps').set(admin);
    expect(all.status).toBe(200);
    expect(all.body.seatMaps.map((m: { name: string }) => m.name)).toEqual(['Screen X', 'Audi 1', 'Audi 2']); // INOX < PVR, then by name
    expect(all.body.seatMaps[1]).toMatchObject({ seatCount: 8, categoryCounts: { premium: 8, regular: 0 } });
    expect(all.body.seatMaps[0].seats).toBeUndefined();

    const filtered = await request(app).get(`/api/seat-maps?venueId=${venueId}`).set(admin);
    expect(filtered.body.seatMaps).toHaveLength(2);
    expect((await request(app).get('/api/seat-maps?venueId=nope').set(admin)).status).toBe(400);
  });

  it('gets one with seats; 404 unknown; 400 bad id', async () => {
    const { body } = await create();
    const res = await request(app).get(`/api/seat-maps/${body.seatMap.id}`).set(admin);
    expect(res.body.seatMap.seats).toHaveLength(12);
    expect((await request(app).get(`/api/seat-maps/${randomUUID()}`).set(admin)).status).toBe(404);
    expect((await request(app).get('/api/seat-maps/123').set(admin)).status).toBe(400);
  });
});

describe('PUT /api/seat-maps/:id', () => {
  it('replaces details and the whole layout, relabelling seats', async () => {
    const { body } = await create();
    const res = await request(app).put(`/api/seat-maps/${body.seatMap.id}`).set(admin).send(layout({
      name: 'Audi 1 (IMAX)', stageLabel: 'IMAX Screen', rows: 2, cols: 2,
      seats: [{ row: 1, col: 0, category: 'vip' }, { row: 1, col: 1, category: 'vip' }],
    }));
    expect(res.status).toBe(200);
    expect(res.body.seatMap).toMatchObject({ name: 'Audi 1 (IMAX)', stageLabel: 'IMAX Screen', rows: 2, cols: 2, seatCount: 2 });
    expect(res.body.seatMap.seats.map((s: { label: string }) => s.label)).toEqual(['A1', 'A2']);
    expect(await seatCount(body.seatMap.id)).toBe(2);
  });

  it('is all-or-nothing: a failing update keeps the old layout', async () => {
    const a = (await create()).body.seatMap;
    await create(layout({ name: 'Taken' }));
    const res = await request(app).put(`/api/seat-maps/${a.id}`).set(admin).send(layout({ name: 'Taken', rows: 1, cols: 1, seats: [{ row: 0, col: 0 }] }));
    expect(res.status).toBe(409);
    expect(await seatCount(a.id)).toBe(12); // old seats untouched
  });

  it('simultaneous saves never mix two layouts', async () => {
    const { body } = await create();
    const url = `/api/seat-maps/${body.seatMap.id}`;
    const results = await Promise.all([
      request(app).put(url).set(admin).send(layout({ rows: 5, cols: 5, seats: block(5, 5) })),
      request(app).put(url).set(admin).send(layout({ rows: 2, cols: 3, seats: block(2, 3) })),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const { rows } = await pool.query<{ rows_count: number; cols_count: number }>('SELECT rows_count, cols_count FROM seat_maps WHERE id = $1', [body.seatMap.id]);
    const expected = rows[0]!.rows_count * rows[0]!.cols_count; // seats always match the saved grid
    expect([25, 6]).toContain(expected);
    expect(await seatCount(body.seatMap.id)).toBe(expected);
  });

  it('404 unknown id, 400 invalid body', async () => {
    expect((await request(app).put(`/api/seat-maps/${randomUUID()}`).set(admin).send(layout())).status).toBe(404);
    const { body } = await create();
    expect((await request(app).put(`/api/seat-maps/${body.seatMap.id}`).set(admin).send({ name: 'Only name' })).status).toBe(400);
  });
});

describe('DELETE /api/seat-maps/:id', () => {
  it('deletes the map and its seats; then 404', async () => {
    const { body } = await create();
    expect((await request(app).delete(`/api/seat-maps/${body.seatMap.id}`).set(admin)).status).toBe(204);
    expect(await seatCount(body.seatMap.id)).toBe(0);
    expect((await request(app).delete(`/api/seat-maps/${body.seatMap.id}`).set(admin)).status).toBe(404);
  });

  it('a venue with seat maps cannot be deleted (409)', async () => {
    await create();
    const res = await request(app).delete(`/api/venues/${venueId}`).set(admin);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/seat maps/);
  });
});
