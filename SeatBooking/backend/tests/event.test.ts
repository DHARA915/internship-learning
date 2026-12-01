import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';
import { signAccessToken } from '../src/utils/jwt.js';

const admin = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'admin' })}` };
const user = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'user' })}` };

const DAY = 24 * 60 * 60 * 1000;
/** ISO time `days` from now, at a fixed minute so tests are stable */
const inDays = (days: number, hour = 18) => {
  const d = new Date(Date.now() + days * DAY);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

let venueId: string;
let hallA: string; // 2 regular + 1 vip
let hallB: string; // 4 regular

const event = (overrides: object = {}) => ({
  seatMapId: hallA,
  title: 'Dune: Part Three',
  description: 'IMAX 3D',
  startsAt: inDays(5),
  durationMinutes: 150,
  prices: { regular: 250, vip: 600 },
  ...overrides,
});
const create = (body: object = event()) => request(app).post('/api/admin/events').set(admin).send(body);
const publish = (id: string) => request(app).post(`/api/admin/events/${id}/publish`).set(admin);
const cancel = (id: string) => request(app).post(`/api/admin/events/${id}/cancel`).set(admin);
const createPublished = async (overrides: object = {}) => {
  const { body } = await create(event(overrides));
  return (await publish(body.event.id)).body.event;
};
const eventSeatCount = async (id: string) =>
  (await pool.query<{ n: number }>('SELECT count(*)::int AS n FROM event_seats WHERE event_id = $1', [id])).rows[0]!.n;

/** Moves an event into the past directly in the database (the API refuses past times). */
const moveToPast = (id: string, endedHoursAgo = 1) =>
  pool.query(`UPDATE events SET starts_at = now() - make_interval(hours => $2 + 2), ends_at = now() - make_interval(hours => $2) WHERE id = $1`, [id, endedHoursAgo]);

beforeEach(async () => {
  await pool.query('TRUNCATE venues CASCADE'); // cascades to seat_maps, seats, events, event_prices, event_seats
  venueId = (await pool.query<{ id: string }>(`INSERT INTO venues (name, city) VALUES ('PVR Icon', 'Mumbai') RETURNING id`)).rows[0]!.id;
  const seatMap = async (name: string, seats: [number, number, string][]) => {
    const res = await request(app).post('/api/seat-maps').set(admin).send({
      venueId, name, rows: 2, cols: 4, seats: seats.map(([row, col, category]) => ({ row, col, category })),
    });
    return res.body.seatMap.id as string;
  };
  hallA = await seatMap('Audi 1', [[0, 0, 'regular'], [0, 1, 'regular'], [1, 0, 'vip']]);
  hallB = await seatMap('Audi 2', [[0, 0, 'regular'], [0, 1, 'regular'], [0, 2, 'regular'], [0, 3, 'regular']]);
});

afterAll(async () => {
  await pool.end();
  redis?.disconnect();
});

describe('access control', () => {
  it('admin endpoints: 401 without a token, 403 for a user', async () => {
    expect((await request(app).get('/api/admin/events')).status).toBe(401);
    const id = randomUUID();
    const calls = [
      request(app).get('/api/admin/events').set(user),
      request(app).post('/api/admin/events').set(user).send(event()),
      request(app).put(`/api/admin/events/${id}`).set(user).send(event()),
      request(app).post(`/api/admin/events/${id}/publish`).set(user),
      request(app).post(`/api/admin/events/${id}/cancel`).set(user),
      request(app).delete(`/api/admin/events/${id}`).set(user),
    ];
    for (const res of await Promise.all(calls)) expect(res.status).toBe(403);
  });

  it('public list needs no login', async () => {
    expect((await request(app).get('/api/events')).status).toBe(200);
  });
});

describe('POST /api/admin/events', () => {
  it('creates a draft with prices, venue, hall and its own copy of every seat', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      title: 'Dune: Part Three', description: 'IMAX 3D', status: 'draft', durationMinutes: 150, isPast: false,
      venue: { id: venueId, name: 'PVR Icon', city: 'Mumbai' }, seatMap: { id: hallA, name: 'Audi 1' },
      prices: { regular: 250, vip: 600 }, minPrice: 250, totalSeats: 3, bookedSeats: 0, availableSeats: 3,
    });
    expect(new Date(res.body.event.endsAt).getTime() - new Date(res.body.event.startsAt).getTime()).toBe(150 * 60_000);
    expect(await eventSeatCount(res.body.event.id)).toBe(3);
  });

  it('needs a price for every category used in the hall, ignores the others', async () => {
    const missing = await create(event({ prices: { regular: 250 } }));
    expect(missing.status).toBe(400);
    expect(missing.body.details).toEqual([{ field: 'prices.vip', message: 'Set a price for VIP seats' }]);

    const extra = await create(event({ prices: { regular: 250, vip: 600, premium: 400 } }));
    expect(extra.body.event.prices).toEqual({ regular: 250, vip: 600 });
  });

  it.each([
    ['a past start time', { startsAt: inDays(-1) }, 'startsAt'],
    ['a time without timezone', { startsAt: '2030-01-01T18:00:00' }, 'startsAt'],
    ['a too short duration', { durationMinutes: 5 }, 'durationMinutes'],
    ['a negative price', { prices: { regular: -1, vip: 600 } }, 'prices.regular'],
    ['3 decimals', { prices: { regular: 9.999, vip: 600 } }, 'prices.regular'],
    ['an unknown category', { prices: { regular: 1, vip: 1, gold: 5 } }, 'prices'],
    ['an unknown hall', { seatMapId: randomUUID() }, 'seatMapId'],
    ['a bad image URL', { imageUrl: 'javascript:alert(1)' }, 'imageUrl'],
  ])('400 for %s', async (_case, overrides, field) => {
    const res = await create(event(overrides));
    expect(res.status).toBe(400);
    expect(res.body.details.map((d: { field: string }) => d.field)).toContain(field);
  });
});

describe('one hall, one event at a time', () => {
  it('409 when times overlap in the same hall; fine back-to-back or in another hall', async () => {
    await create(); // day 5, 18:00-20:30
    const clash = await create(event({ startsAt: inDays(5, 19) }));
    expect(clash.status).toBe(409);
    expect(clash.body.details).toEqual([{ field: 'startsAt', message: 'This hall already has another event at that time' }]);

    const after = new Date(new Date(inDays(5)).getTime() + 150 * 60_000).toISOString(); // starts exactly when the first ends
    expect((await create(event({ startsAt: after }))).status).toBe(201);
    expect((await create(event({ seatMapId: hallB, prices: { regular: 200 } }))).status).toBe(201);
  });

  it('two simultaneous creates for the same slot: exactly one wins', async () => {
    const results = await Promise.all([create(), create(), create()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    const { rows } = await pool.query<{ n: number }>('SELECT count(*)::int AS n FROM events');
    expect(rows[0]!.n).toBe(1);
  });

  it('a cancelled event frees its slot', async () => {
    const { body } = await create();
    await cancel(body.event.id);
    expect((await create()).status).toBe(201);
  });
});

describe('PUT /api/admin/events/:id', () => {
  it('updates details, time and prices', async () => {
    const { body } = await create();
    const res = await request(app).put(`/api/admin/events/${body.event.id}`).set(admin)
      .send(event({ title: 'Dune 3 (IMAX)', startsAt: inDays(6), durationMinutes: 165, prices: { regular: 300, vip: 700 }, description: '' }));
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ title: 'Dune 3 (IMAX)', durationMinutes: 165, prices: { regular: 300, vip: 700 }, description: null });
  });

  it('changing the hall of a draft makes a fresh copy of the new hall\'s seats', async () => {
    const { body } = await create();
    const res = await request(app).put(`/api/admin/events/${body.event.id}`).set(admin).send(event({ seatMapId: hallB, prices: { regular: 200 } }));
    expect(res.body.event).toMatchObject({ seatMap: { id: hallB }, totalSeats: 4, prices: { regular: 200 } });
    expect(await eventSeatCount(body.event.id)).toBe(4);
  });

  it('the hall of a published event cannot change; a cancelled event cannot be edited', async () => {
    const published = await createPublished();
    const moved = await request(app).put(`/api/admin/events/${published.id}`).set(admin).send(event({ seatMapId: hallB, prices: { regular: 1 } }));
    expect(moved.status).toBe(400);
    expect(moved.body.details[0].field).toBe('seatMapId');

    await cancel(published.id);
    expect((await request(app).put(`/api/admin/events/${published.id}`).set(admin).send(event())).status).toBe(409);
  });

  it('409 overlap on update, 404 unknown id', async () => {
    await create();
    const { body } = await create(event({ startsAt: inDays(8) }));
    expect((await request(app).put(`/api/admin/events/${body.event.id}`).set(admin).send(event())).status).toBe(409);
    expect((await request(app).put(`/api/admin/events/${randomUUID()}`).set(admin).send(event())).status).toBe(404);
  });
});

describe('publish / cancel / delete', () => {
  it('draft -> published -> cancelled, with timestamps; repeated actions are 409', async () => {
    const { body } = await create();
    const p = await publish(body.event.id);
    expect(p.status).toBe(200);
    expect(p.body.event.status).toBe('published');
    expect(p.body.event.publishedAt).toBeTruthy();
    expect((await publish(body.event.id)).status).toBe(409);

    const c = await cancel(body.event.id);
    expect(c.body.event).toMatchObject({ status: 'cancelled' });
    expect(c.body.event.cancelledAt).toBeTruthy();
    expect((await cancel(body.event.id)).status).toBe(409);
    expect((await publish(body.event.id)).status).toBe(409);
  });

  it('an event that already started cannot be published; an ended one cannot be cancelled', async () => {
    const { body } = await create();
    await moveToPast(body.event.id);
    expect((await publish(body.event.id)).body.message).toMatch(/already started/);
    expect((await cancel(body.event.id)).body.message).toMatch(/already ended/);
  });

  it('delete: drafts and cancelled events yes, published no; seats and prices go with it', async () => {
    const draft = (await create()).body.event;
    expect((await request(app).delete(`/api/admin/events/${draft.id}`).set(admin)).status).toBe(204);
    expect(await eventSeatCount(draft.id)).toBe(0);

    const published = await createPublished();
    const res = await request(app).delete(`/api/admin/events/${published.id}`).set(admin);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Cancel the event/);
    await cancel(published.id);
    expect((await request(app).delete(`/api/admin/events/${published.id}`).set(admin)).status).toBe(204);
    expect((await request(app).delete(`/api/admin/events/${published.id}`).set(admin)).status).toBe(404);
  });

  it('an event with bookings (even cancelled ones) cannot be deleted', async () => {
    const { body } = await create();
    // a booking made directly in the database (the booking API is tested in booking.test.ts)
    const userId = (await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash) VALUES ('Booker', $1, 'x') RETURNING id`, [`booker-${randomUUID()}@example.com`],
    )).rows[0]!.id;
    await pool.query(
      `INSERT INTO reservations (code, event_id, user_id, seat_count, total_amount) VALUES ($1, $2, $3, 1, 250)`,
      [`T-${randomUUID().slice(0, 8)}`, body.event.id, userId],
    );
    await cancel(body.event.id); // cancels the booking too
    const res = await request(app).delete(`/api/admin/events/${body.event.id}`).set(admin);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/bookings/);
  });
});

describe('admin list', () => {
  it('lists every status, newest first, and filters by status and venue', async () => {
    await create(event({ title: 'Draft one', startsAt: inDays(3) }));
    await createPublished({ title: 'Published one', startsAt: inDays(4) });
    const all = await request(app).get('/api/admin/events').set(admin);
    expect(all.body.events.map((e: { title: string }) => e.title)).toEqual(['Published one', 'Draft one']);
    const drafts = await request(app).get('/api/admin/events?status=draft').set(admin);
    expect(drafts.body.events.map((e: { title: string }) => e.title)).toEqual(['Draft one']);
    expect((await request(app).get(`/api/admin/events?venueId=${randomUUID()}`).set(admin)).body.events).toEqual([]);
    expect((await request(app).get('/api/admin/events?status=done').set(admin)).status).toBe(400);
  });
});

describe('public /api/events', () => {
  it('shows only published events that have not ended, soonest first', async () => {
    await create(event({ title: 'Draft', startsAt: inDays(2) }));
    await createPublished({ title: 'Later', startsAt: inDays(9) });
    await createPublished({ title: 'Sooner', startsAt: inDays(3) });
    const cancelled = await createPublished({ title: 'Cancelled', startsAt: inDays(4) });
    await cancel(cancelled.id);
    const ended = await createPublished({ title: 'Ended', startsAt: inDays(6) });
    await moveToPast(ended.id);

    const res = await request(app).get('/api/events');
    expect(res.body.events.map((e: { title: string }) => e.title)).toEqual(['Sooner', 'Later']);
  });

  it('searches title or venue and filters by city (case-insensitive)', async () => {
    await createPublished({ title: 'Dune', startsAt: inDays(3) });
    await createPublished({ title: 'Jazz Night', startsAt: inDays(4) });
    expect((await request(app).get('/api/events?q=jaz')).body.events.map((e: { title: string }) => e.title)).toEqual(['Jazz Night']);
    expect((await request(app).get('/api/events?q=pvr')).body.events).toHaveLength(2);
    expect((await request(app).get('/api/events?q=100%25')).body.events).toHaveLength(0); // "%" is not a wildcard
    expect((await request(app).get('/api/events?city=MUMBAI')).body.events).toHaveLength(2);
    expect((await request(app).get('/api/events?city=Pune')).body.events).toHaveLength(0);
  });

  it('GET /api/events/:id: published only, drafts are 404', async () => {
    const draft = (await create(event({ startsAt: inDays(2) }))).body.event;
    const published = await createPublished({ startsAt: inDays(3) });
    expect((await request(app).get(`/api/events/${published.id}`)).body.event.title).toBe('Dune: Part Three');
    expect((await request(app).get(`/api/events/${draft.id}`)).status).toBe(404);
    expect((await request(app).get('/api/events/nope')).status).toBe(400);
  });
});

describe('halls and venues that events use are protected', () => {
  it('seat map: rename ok, re-drawing seats / moving venue / deleting is 409', async () => {
    await create();
    const base = { venueId, name: 'Audi 1', rows: 2, cols: 4, seats: [{ row: 0, col: 0 }, { row: 0, col: 1 }, { row: 1, col: 0, category: 'vip' }] };

    const renamed = await request(app).put(`/api/seat-maps/${hallA}`).set(admin).send({ ...base, name: 'Audi 1 (IMAX)' });
    expect(renamed.status).toBe(200);

    const redrawn = await request(app).put(`/api/seat-maps/${hallA}`).set(admin).send({ ...base, seats: [{ row: 0, col: 0 }] });
    expect(redrawn.status).toBe(409);

    const otherVenue = (await pool.query<{ id: string }>(`INSERT INTO venues (name, city) VALUES ('INOX', 'Pune') RETURNING id`)).rows[0]!.id;
    expect((await request(app).put(`/api/seat-maps/${hallA}`).set(admin).send({ ...base, venueId: otherVenue })).status).toBe(409);

    expect((await request(app).delete(`/api/seat-maps/${hallA}`).set(admin)).status).toBe(409);
    expect((await pool.query('SELECT 1 FROM seats WHERE seat_map_id = $1', [hallA])).rowCount).toBe(3); // untouched
  });
});
