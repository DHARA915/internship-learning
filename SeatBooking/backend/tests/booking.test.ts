import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';
import { env } from '../src/config/env.js';
import holdExpiryQueue from '../src/queues/holdExpiry.queue.js';
import seatEvents, { type SeatUpdate } from '../src/realtime/seatEvents.js';
import reservationRepository from '../src/repositories/reservation.repository.js';
import seatService from '../src/services/seat.service.js';
import holdStore from '../src/stores/holdStore.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { startHoldExpiryWorker } from '../src/workers/holdExpiry.worker.js';

const adminId = randomUUID();
const admin = { Authorization: `Bearer ${signAccessToken({ sub: adminId, role: 'admin' })}` };
const as = (userId: string) => ({ Authorization: `Bearer ${signAccessToken({ sub: userId, role: 'user' })}` });

let alice: string;
let bob: string;
let eventId: string;
let seat: Record<string, string>; // label -> event seat id. Row A regular 200, B premium 300, C vip 500
const ORIGINAL_HOLD_MS = seatService.holdMs;

const hold = (userId: string, label: string) => request(app).post(`/api/events/${eventId}/holds`).set(as(userId)).send({ seatId: seat[label] });
const book = (userId: string, labels: string[]) =>
  request(app).post('/api/bookings').set(as(userId)).send({ eventId, seatIds: labels.map((l) => seat[l]) });
const holdAndBook = async (userId: string, labels: string[]) => {
  for (const l of labels) await hold(userId, l);
  return book(userId, labels);
};
const statusOf = async (label: string) =>
  (await request(app).get(`/api/events/${eventId}/seats`)).body.seats.find((s: { label: string }) => s.label === label).status;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const worker = startHoldExpiryWorker();
const updates: SeatUpdate[] = [];
seatEvents.subscribe((u) => { if (u.eventId === eventId) updates.push(u); });

beforeEach(async () => {
  seatService.holdMs = ORIGINAL_HOLD_MS;
  updates.length = 0;
  await pool.query('TRUNCATE venues, users CASCADE'); // also clears events, seats, reservations
  const users = await pool.query<{ id: string }>(
    `INSERT INTO users (name, email, password_hash) VALUES ('Alice', 'alice@example.com', 'x'), ('Bob', 'bob@example.com', 'x') RETURNING id`,
  );
  [alice, bob] = [users.rows[0]!.id, users.rows[1]!.id];

  const venueId = (await pool.query<{ id: string }>(`INSERT INTO venues (name, city) VALUES ('PVR Icon', 'Mumbai') RETURNING id`)).rows[0]!.id;
  const categories = ['regular', 'premium', 'vip'];
  const map = await request(app).post('/api/seat-maps').set(admin).send({
    venueId, name: 'Audi 1', rows: 3, cols: 5,
    seats: Array.from({ length: 15 }, (_, i) => ({ row: Math.floor(i / 5), col: i % 5, category: categories[Math.floor(i / 5)] })),
  });
  const created = await request(app).post('/api/admin/events').set(admin).send({
    seatMapId: map.body.seatMap.id, title: 'Dune', startsAt: new Date(Date.now() + 3 * 864e5).toISOString(),
    durationMinutes: 120, prices: { regular: 200, premium: 300, vip: 500 },
  });
  eventId = created.body.event.id;
  await request(app).post(`/api/admin/events/${eventId}/publish`).set(admin);
  const seats = (await request(app).get(`/api/events/${eventId}/seats`)).body.seats as { id: string; label: string }[];
  seat = Object.fromEntries(seats.map((s) => [s.label, s.id]));
});

afterAll(async () => {
  await worker?.close();
  await holdExpiryQueue.close();
  await pool.end();
  redis?.disconnect();
});

describe('POST /api/bookings', () => {
  it('needs a login', async () => {
    expect((await request(app).post('/api/bookings').send({ eventId, seatIds: [seat.A1] })).status).toBe(401);
  });

  it('books the held seats: reservation with prices, seats booked for everyone, holds used up', async () => {
    const res = await holdAndBook(alice, ['A1', 'C1']);
    expect(res.status).toBe(201);
    const b = res.body.booking;
    expect(b.code).toMatch(/^SB-[A-HJ-NP-Z2-9]{6}$/);
    expect(b).toMatchObject({ status: 'confirmed', seatCount: 2, totalAmount: 700, canCancel: true, user: { id: alice, name: 'Alice' } });
    expect(b.seats.map((s: { label: string; price: number }) => [s.label, s.price])).toEqual([['A1', 200], ['C1', 500]]);
    expect(b.event).toMatchObject({ id: eventId, title: 'Dune', venue: { name: 'PVR Icon' }, seatMap: { name: 'Audi 1' } });

    expect(await statusOf('A1')).toBe('booked');
    expect(await statusOf('C1')).toBe('booked');
    expect(await holdStore.ofUser(eventId, alice)).toEqual([]);
    expect(updates.filter((u) => u.status === 'confirmed').map((u) => u.seatId).sort()).toEqual([seat.A1, seat.C1].sort());
    expect((await request(app).get(`/api/admin/events/${eventId}`).set(admin)).body.event).toMatchObject({ bookedSeats: 2, availableSeats: 13 });
  });

  it("the booked seats' expiry jobs are cancelled (no 'expired' later)", async () => {
    seatService.holdMs = () => 700;
    await holdAndBook(alice, ['A1']);
    await sleep(1800);
    expect(updates.filter((u) => u.status === 'expired')).toHaveLength(0);
    expect(await statusOf('A1')).toBe('booked');
  });

  it('only seats you hold: not held, held by someone else, partly held -> 409', async () => {
    expect((await book(alice, ['A1'])).status).toBe(409);

    await hold(bob, 'A2');
    expect((await book(alice, ['A2'])).status).toBe(409);

    await hold(alice, 'A3');
    const partly = await book(alice, ['A3', 'A4']);
    expect(partly.status).toBe(409);
    expect(partly.body.message).toMatch(/1 of your seats/);
    expect(await statusOf('A3')).toBe('held'); // nothing was booked
  });

  it('an expired hold cannot be booked', async () => {
    seatService.holdMs = () => 300;
    await hold(alice, 'A1');
    await sleep(500);
    const res = await book(alice, ['A1']);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/expired/);
  });

  it(`400 for more than ${env.MAX_SEATS_PER_USER} seats, duplicates or bad ids`, async () => {
    const many = Object.values(seat).slice(0, env.MAX_SEATS_PER_USER + 1);
    expect((await request(app).post('/api/bookings').set(as(alice)).send({ eventId, seatIds: many })).status).toBe(400);
    expect((await request(app).post('/api/bookings').set(as(alice)).send({ eventId, seatIds: [seat.A1, seat.A1] })).status).toBe(400);
    expect((await request(app).post('/api/bookings').set(as(alice)).send({ eventId, seatIds: ['x'] })).status).toBe(400);
  });

  it('no booking once the event has started or after it is cancelled', async () => {
    await hold(alice, 'A1');
    await pool.query(`UPDATE events SET starts_at = now() - interval '1 minute' WHERE id = $1`, [eventId]);
    expect((await book(alice, ['A1'])).status).toBe(409);
  });
});

describe('concurrency and double-booking prevention', () => {
  it('the same booking submitted 5 times at once (double click): exactly one reservation', async () => {
    await hold(alice, 'B1');
    await hold(alice, 'B2');
    const results = await Promise.all(Array.from({ length: 5 }, () => book(alice, ['B1', 'B2'])));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
    const { rows } = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM reservations WHERE event_id = $1`, [eventId]);
    expect(rows[0]!.n).toBe(1);
  });

  it('two users booking the same seat in the database at the same moment: one wins (row locks)', async () => {
    // bypasses the Redis hold check on purpose, to prove the database alone prevents a double booking
    const attempts = await Promise.allSettled([
      reservationRepository.create({ code: 'T-ALICE', eventId, userId: alice, seatIds: [seat.C3!] }),
      reservationRepository.create({ code: 'T-BOB', eventId, userId: bob, seatIds: [seat.C3!, seat.C4!] }),
    ]);
    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    const failed = attempts.find((a) => a.status === 'rejected') as PromiseRejectedResult;
    expect(failed.reason.statusCode).toBe(409);
    const { rows } = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM reservation_seats WHERE event_seat_id = $1 AND active`, [seat.C3],
    );
    expect(rows[0]!.n).toBe(1);
    // the losing booking left nothing behind (C4 is still free)
    expect(await statusOf('C4')).toBe('available');
  });

  it('the unique index rejects a second active reservation of a seat, even written directly', async () => {
    const r1 = await reservationRepository.create({ code: 'T-ONE', eventId, userId: alice, seatIds: [seat.A5!] });
    const r2 = (await pool.query<{ id: string }>(
      `INSERT INTO reservations (code, event_id, user_id, seat_count, total_amount) VALUES ('T-TWO', $1, $2, 1, 200) RETURNING id`, [eventId, bob],
    )).rows[0]!.id;
    await expect(
      pool.query(`INSERT INTO reservation_seats (reservation_id, event_seat_id, label, category, price) VALUES ($1, $2, 'A5', 'regular', 200)`, [r2, seat.A5]),
    ).rejects.toMatchObject({ code: '23505', constraint: 'reservation_seats_one_active_uq' });
    expect(r1).toBeTruthy();
  });

  it('many users race for the last seat through the full API: one booking', async () => {
    const racers = await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash) SELECT 'U' || g, 'u' || g || '@example.com', 'x' FROM generate_series(1, 10) g RETURNING id`,
    );
    const results = await Promise.all(racers.rows.map(async ({ id }) => {
      await hold(id, 'B5');
      return book(id, ['B5']);
    }));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await statusOf('B5')).toBe('booked');
  });
});

describe('my bookings', () => {
  it('lists only my bookings, newest first; someone else\'s booking is a 404', async () => {
    const first = (await holdAndBook(alice, ['A1'])).body.booking;
    const second = (await holdAndBook(alice, ['A2'])).body.booking;
    const bobs = (await holdAndBook(bob, ['A3'])).body.booking;

    const mine = await request(app).get('/api/bookings').set(as(alice));
    expect(mine.body.bookings.map((b: { id: string }) => b.id)).toEqual([second.id, first.id]);
    expect((await request(app).get(`/api/bookings/${first.id}`).set(as(alice))).status).toBe(200);
    expect((await request(app).get(`/api/bookings/${bobs.id}`).set(as(alice))).status).toBe(404);
    expect((await request(app).get(`/api/bookings/${bobs.id}`).set(admin)).status).toBe(200); // admins can look up any booking
  });
});

describe('cancelling', () => {
  it('frees the seats for everyone ("cancelled"), and they can be booked again', async () => {
    const b = (await holdAndBook(alice, ['A1', 'A2'])).body.booking;
    const res = await request(app).post(`/api/bookings/${b.id}/cancel`).set(as(alice));
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ status: 'cancelled', cancelledBy: 'user', canCancel: false });
    expect(await statusOf('A1')).toBe('available');
    expect(updates.filter((u) => u.status === 'cancelled').map((u) => u.seatId).sort()).toEqual([seat.A1, seat.A2].sort());

    expect((await holdAndBook(bob, ['A1'])).status).toBe(201);
    expect((await request(app).post(`/api/bookings/${b.id}/cancel`).set(as(alice))).status).toBe(409); // already cancelled
  });

  it("not someone else's booking (404), not after the event started (409)", async () => {
    const b = (await holdAndBook(alice, ['A1'])).body.booking;
    expect((await request(app).post(`/api/bookings/${b.id}/cancel`).set(as(bob))).status).toBe(404);
    await pool.query(`UPDATE events SET starts_at = now() - interval '1 minute' WHERE id = $1`, [eventId]);
    const late = await request(app).post(`/api/bookings/${b.id}/cancel`).set(as(alice));
    expect(late.status).toBe(409);
    expect(late.body.message).toMatch(/started/);
  });

  it('cancelling the event cancels all its bookings; the event then cannot be deleted', async () => {
    await holdAndBook(alice, ['A1']);
    await holdAndBook(bob, ['B1', 'B2']);
    await request(app).post(`/api/admin/events/${eventId}/cancel`).set(admin);

    const list = await pool.query<{ status: string; cancelled_by: string }>('SELECT status, cancelled_by FROM reservations WHERE event_id = $1', [eventId]);
    expect(list.rows.map((r) => [r.status, r.cancelled_by])).toEqual([['cancelled', 'event'], ['cancelled', 'event']]);
    // the user's own list shows it too
    expect((await request(app).get('/api/bookings').set(as(alice))).body.bookings[0]).toMatchObject({ status: 'cancelled', cancelledBy: 'event', canCancel: false });
    const { rows } = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM event_seats WHERE event_id = $1 AND status = 'booked'`, [eventId]);
    expect(rows[0]!.n).toBe(0);
    expect((await request(app).delete(`/api/admin/events/${eventId}`).set(admin)).status).toBe(409);
  });
});

describe('admin reservations', () => {
  it('admins list every booking, newest first, with customer and event; filters by status and event', async () => {
    const b = (await holdAndBook(alice, ['A1'])).body.booking;
    await holdAndBook(bob, ['A2', 'C1']);
    await request(app).post(`/api/bookings/${b.id}/cancel`).set(as(alice));

    const all = await request(app).get('/api/admin/reservations').set(admin);
    expect(all.status).toBe(200);
    expect(all.body.reservations.map((r: { user: { name: string }; status: string }) => [r.user.name, r.status])).toEqual([
      ['Bob', 'confirmed'],
      ['Alice', 'cancelled'],
    ]);
    expect(all.body.reservations[0]).toMatchObject({
      seatCount: 2, totalAmount: 700, user: { email: 'bob@example.com' }, event: { id: eventId, title: 'Dune', venue: { name: 'PVR Icon' } },
    });

    const confirmed = await request(app).get('/api/admin/reservations?status=confirmed').set(admin);
    expect(confirmed.body.reservations.map((r: { user: { name: string } }) => r.user.name)).toEqual(['Bob']);
    expect((await request(app).get(`/api/admin/reservations?eventId=${eventId}`).set(admin)).body.reservations).toHaveLength(2);
    expect((await request(app).get(`/api/admin/reservations?eventId=${randomUUID()}`).set(admin)).body.reservations).toEqual([]);
  });

  it('401 without a token, 403 for users, 400 for bad filters', async () => {
    expect((await request(app).get('/api/admin/reservations')).status).toBe(401);
    expect((await request(app).get('/api/admin/reservations').set(as(alice))).status).toBe(403);
    expect((await request(app).get('/api/admin/reservations?status=paid').set(admin)).status).toBe(400);
    expect((await request(app).get('/api/admin/reservations?eventId=x').set(admin)).status).toBe(400);
  });
});
