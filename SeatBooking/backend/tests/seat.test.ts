import { randomUUID } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';
import { env } from '../src/config/env.js';
import holdExpiryQueue from '../src/queues/holdExpiry.queue.js';
import { createSocketServer } from '../src/realtime/socket.js';
import seatEvents, { type SeatUpdate } from '../src/realtime/seatEvents.js';
import seatService from '../src/services/seat.service.js';
import holdStore from '../src/stores/holdStore.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { startHoldExpiryWorker } from '../src/workers/holdExpiry.worker.js';

/**
 * Runs against the in-memory hold store by default (.env.test has no REDIS_URL).
 * Against Redis + BullMQ:  REDIS_URL=redis://localhost:6379/1 npm test
 */
const tokenFor = (userId: string, role: 'user' | 'admin' = 'user') => ({ Authorization: `Bearer ${signAccessToken({ sub: userId, role })}` });
const admin = tokenFor(randomUUID(), 'admin');
const users = Array.from({ length: 30 }, () => randomUUID());
const [alice, bob] = [users[0]!, users[1]!];
const as = (userId: string) => tokenFor(userId);

let eventId: string;
let seatIds: string[]; // 15 seats: row A regular x5, B premium x5, C vip x5
const ORIGINAL_HOLD_MS = seatService.holdMs;

const seats = (userId?: string) => {
  const r = request(app).get(`/api/events/${eventId}/seats`);
  return userId ? r.set(as(userId)) : r;
};
const hold = (userId: string, seatId: string) => request(app).post(`/api/events/${eventId}/holds`).set(as(userId)).send({ seatId });
const release = (userId: string, seatId: string) => request(app).delete(`/api/events/${eventId}/holds/${seatId}`).set(as(userId));
const statusOf = async (seatId: string, userId?: string) => (await seats(userId)).body.seats.find((s: { id: string }) => s.id === seatId);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const worker = startHoldExpiryWorker(); // null without Redis (timers are used then)
// updates of the current test's event only (a hold from an earlier test may expire during a later one)
const updates: SeatUpdate[] = [];
seatEvents.subscribe((u) => { if (u.eventId === eventId) updates.push(u); });

beforeAll(async () => {
  if (redis) await redis.flushdb(); // test database 1 only
});

beforeEach(async () => {
  seatService.holdMs = ORIGINAL_HOLD_MS;
  updates.length = 0;
  await pool.query('TRUNCATE venues CASCADE');
  const venueId = (await pool.query<{ id: string }>(`INSERT INTO venues (name, city) VALUES ('PVR Icon', 'Mumbai') RETURNING id`)).rows[0]!.id;
  const categories = ['regular', 'premium', 'vip'];
  const map = await request(app).post('/api/seat-maps').set(admin).send({
    venueId, name: 'Audi 1', rows: 3, cols: 5,
    seats: Array.from({ length: 15 }, (_, i) => ({ row: Math.floor(i / 5), col: i % 5, category: categories[Math.floor(i / 5)] })),
  });
  const startsAt = new Date(Date.now() + 3 * 864e5).toISOString();
  const created = await request(app).post('/api/admin/events').set(admin).send({
    seatMapId: map.body.seatMap.id, title: 'Dune', startsAt, durationMinutes: 120, prices: { regular: 200, premium: 300, vip: 500 },
  });
  eventId = created.body.event.id;
  await request(app).post(`/api/admin/events/${eventId}/publish`).set(admin);
  seatIds = (await seats()).body.seats.map((s: { id: string }) => s.id);
});

afterAll(async () => {
  await worker?.close();
  await holdExpiryQueue.close();
  await pool.end();
  redis?.disconnect();
});

describe('GET /api/events/:id/seats', () => {
  it('is public: layout, price per seat, everything available', async () => {
    const res = await seats();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Dune', stageLabel: 'Screen', rows: 3, cols: 5, myHold: null, open: true, maxSeatsPerUser: env.MAX_SEATS_PER_USER });
    expect(res.body.seats).toHaveLength(15);
    expect(res.body.seats[0]).toMatchObject({ label: 'A1', category: 'regular', price: 200, status: 'available', heldByMe: false });
    expect(res.body.seats[14]).toMatchObject({ label: 'C5', category: 'vip', price: 500 });
    expect(res.body.seats[0].holderId).toBeUndefined(); // never exposed
  });

  it('404 for drafts and unknown events, 400 for a bad id', async () => {
    await pool.query(`UPDATE events SET status = 'draft' WHERE id = $1`, [eventId]);
    await seatService.eventChanged(eventId, 'updated');
    expect((await seats()).status).toBe(404);
    expect((await request(app).get(`/api/events/${randomUUID()}/seats`)).status).toBe(404);
    expect((await request(app).get('/api/events/x/seats')).status).toBe(400);
  });
});

describe('holding seats', () => {
  it('needs a login', async () => {
    expect((await request(app).post(`/api/events/${eventId}/holds`).send({ seatId: seatIds[0] })).status).toBe(401);
  });

  it('holds a seat for HOLD_TTL; everyone sees it held, only the holder sees "heldByMe"', async () => {
    const before = Date.now();
    const res = await hold(alice, seatIds[0]!);
    expect(res.status).toBe(201);
    expect(res.body.hold.label).toBe('A1');
    expect(res.body.hold.expiresAt).toBeGreaterThanOrEqual(before + env.SEAT_HOLD_TTL_SECONDS * 1000 - 50);
    expect(res.body.hold.expiresAt).toBeLessThanOrEqual(Date.now() + env.SEAT_HOLD_TTL_SECONDS * 1000 + 50);

    expect(await statusOf(seatIds[0]!, alice)).toMatchObject({ status: 'held', heldByMe: true });
    expect(await statusOf(seatIds[0]!, bob)).toMatchObject({ status: 'held', heldByMe: false });
    expect(await statusOf(seatIds[0]!)).toMatchObject({ status: 'held', heldByMe: false });
    expect((await seats(alice)).body.myHold).toEqual({ seatIds: [seatIds[0]], expiresAt: res.body.hold.expiresAt });
    expect(updates).toEqual([{ eventId, seatId: seatIds[0], status: 'held', userId: alice, holdExpiresAt: res.body.hold.expiresAt }]);
  });

  it('holding your own seat again is a no-op (200); someone else gets 409', async () => {
    const first = await hold(alice, seatIds[0]!);
    const again = await hold(alice, seatIds[0]!);
    expect(again.status).toBe(200);
    expect(again.body.hold.expiresAt).toBe(first.body.hold.expiresAt);
    const other = await hold(bob, seatIds[0]!);
    expect(other.status).toBe(409);
    expect(other.body.message).toMatch(/taken by someone else/);
  });

  it('all of a user\'s seats share the first seat\'s expiry (one countdown)', async () => {
    const first = await hold(alice, seatIds[0]!);
    await sleep(30);
    const second = await hold(alice, seatIds[1]!);
    expect(Math.abs(second.body.hold.expiresAt - first.body.hold.expiresAt)).toBeLessThanOrEqual(2);
  });

  it(`at most MAX_SEATS_PER_USER (${env.MAX_SEATS_PER_USER}) per user per event; releasing frees a slot`, async () => {
    for (const id of seatIds.slice(0, env.MAX_SEATS_PER_USER)) expect((await hold(alice, id)).status).toBe(201);
    const over = await hold(alice, seatIds[env.MAX_SEATS_PER_USER]!);
    expect(over.status).toBe(409);
    expect(over.body.message).toMatch(/at most/);
    await release(alice, seatIds[0]!);
    expect((await hold(alice, seatIds[env.MAX_SEATS_PER_USER]!)).status).toBe(201);
  });

  it('a booked seat cannot be held', async () => {
    await pool.query(`UPDATE event_seats SET status = 'booked' WHERE id = $1`, [seatIds[0]]);
    await seatService.eventChanged(eventId, 'updated');
    expect(await statusOf(seatIds[0]!)).toMatchObject({ status: 'booked' });
    const res = await hold(alice, seatIds[0]!);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already booked/);
  });

  it('400 for a bad seat id, 404 for a seat of another event', async () => {
    expect((await hold(alice, 'nope')).status).toBe(400);
    expect((await hold(alice, randomUUID())).status).toBe(404);
  });
});

describe('concurrency', () => {
  it('25 users click the same seat at the same moment: exactly one gets it', async () => {
    const contenders = users.slice(0, 25);
    const results = await Promise.all(contenders.map((u) => hold(u, seatIds[7]!)));
    const winners = results.filter((r) => r.status === 201);
    expect(winners).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(24);

    const winner = contenders[results.indexOf(winners[0]!)]!;
    expect(await statusOf(seatIds[7]!, winner)).toMatchObject({ status: 'held', heldByMe: true });
    expect(updates.filter((u) => u.status === 'held')).toHaveLength(1);
  });

  it('one user grabbing 15 seats at once never exceeds the limit', async () => {
    const results = await Promise.all(seatIds.map((id) => hold(alice, id)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(env.MAX_SEATS_PER_USER);
    expect((await holdStore.ofUser(eventId, alice)).length).toBe(env.MAX_SEATS_PER_USER);
  });

  it('two users racing for two seats each get a consistent outcome', async () => {
    const [a1, a2, b1, b2] = await Promise.all([hold(alice, seatIds[0]!), hold(alice, seatIds[1]!), hold(bob, seatIds[1]!), hold(bob, seatIds[0]!)]);
    expect([a1.status, b2.status].sort()).toEqual([201, 409]); // seat 0: one of them
    expect([a2.status, b1.status].sort()).toEqual([201, 409]); // seat 1: one of them
  });
});

describe('releasing', () => {
  it('the holder can release (204): the seat is available again for everyone', async () => {
    await hold(alice, seatIds[0]!);
    expect((await release(alice, seatIds[0]!)).status).toBe(204);
    expect(await statusOf(seatIds[0]!)).toMatchObject({ status: 'available' });
    expect(updates.at(-1)).toEqual({ eventId, seatId: seatIds[0], status: 'available' });
    expect((await hold(bob, seatIds[0]!)).status).toBe(201);
  });

  it("someone else's hold cannot be released (404)", async () => {
    await hold(alice, seatIds[0]!);
    expect((await release(bob, seatIds[0]!)).status).toBe(404);
    expect(await statusOf(seatIds[0]!)).toMatchObject({ status: 'held' });
  });
});

describe('automatic expiry (BullMQ delayed job, or a timer without Redis)', () => {
  it('releases the seats when the time is up and broadcasts "expired"', async () => {
    seatService.holdMs = () => 800;
    await hold(alice, seatIds[0]!);
    await hold(alice, seatIds[1]!);
    expect(await statusOf(seatIds[0]!)).toMatchObject({ status: 'held' });

    await sleep(2500);
    expect(await statusOf(seatIds[0]!)).toMatchObject({ status: 'available' });
    expect(await statusOf(seatIds[1]!)).toMatchObject({ status: 'available' });
    expect(updates.filter((u) => u.status === 'expired').map((u) => u.seatId).sort()).toEqual([seatIds[0], seatIds[1]].sort());
    expect((await seats(alice)).body.myHold).toBeNull();
    expect((await hold(bob, seatIds[0]!)).status).toBe(201); // and someone else can take it
  });

  it('a released hold does not "expire" later', async () => {
    seatService.holdMs = () => 600;
    await hold(alice, seatIds[0]!);
    await release(alice, seatIds[0]!);
    await sleep(1800);
    expect(updates.filter((u) => u.status === 'expired')).toHaveLength(0);
  });

  it('a seat re-taken by someone else is not released by the old expiry', async () => {
    seatService.holdMs = () => 600;
    await hold(alice, seatIds[0]!);
    await sleep(700); // alice's hold has run out in the store
    seatService.holdMs = ORIGINAL_HOLD_MS;
    expect((await hold(bob, seatIds[0]!)).status).toBe(201);
    await sleep(1500); // alice's expiry job runs now
    expect(await statusOf(seatIds[0]!, bob)).toMatchObject({ status: 'held', heldByMe: true });
  });
});

describe('closed events and cache invalidation', () => {
  it('no holds once the event has started', async () => {
    await pool.query(`UPDATE events SET starts_at = now() - interval '5 minutes', ends_at = now() + interval '1 hour' WHERE id = $1`, [eventId]);
    await seatService.eventChanged(eventId, 'updated');
    const res = await hold(alice, seatIds[0]!);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/closed/);
    expect((await seats()).body.open).toBe(false);
  });

  it('cancelling the event closes the seat map at once (cache invalidated)', async () => {
    expect((await seats()).status).toBe(200); // now cached
    await request(app).post(`/api/admin/events/${eventId}/cancel`).set(admin);
    expect((await seats()).status).toBe(404);
  });

  it('a price change shows up at once (cache invalidated)', async () => {
    const before = await seats(); // cached
    expect(before.body.seats[0].price).toBe(200);
    const event = (await request(app).get(`/api/admin/events/${eventId}`).set(admin)).body.event;
    await request(app).put(`/api/admin/events/${eventId}`).set(admin).send({
      seatMapId: event.seatMap.id, title: event.title, startsAt: event.startsAt, durationMinutes: event.durationMinutes,
      prices: { regular: 250, premium: 300, vip: 500 },
    });
    expect((await seats()).body.seats[0].price).toBe(250);
  });
});

describe('Socket.IO live updates', () => {
  it('viewers in the event room receive held / available updates', async () => {
    const server = http.createServer(app);
    const io = createSocketServer(server);
    await new Promise<void>((r) => server.listen(0, r));
    const client: Socket = connect(`http://localhost:${(server.address() as AddressInfo).port}`, { transports: ['websocket'] });
    try {
      const joined = await new Promise<{ ok: boolean }>((r) => client.emit('event:join', { eventId }, r));
      expect(joined.ok).toBe(true);

      const received: SeatUpdate[] = [];
      client.on('seat:update', (u: SeatUpdate) => received.push(u));
      await hold(alice, seatIds[3]!);
      await release(alice, seatIds[3]!);
      await sleep(200);
      expect(received.map((u) => [u.seatId, u.status])).toEqual([[seatIds[3], 'held'], [seatIds[3], 'available']]);
      expect(received[0]!.userId).toBe(alice);

      const bad = await new Promise<{ ok: boolean }>((r) => client.emit('event:join', { eventId: 'nope' }, r));
      expect(bad.ok).toBe(false);
    } finally {
      client.close();
      await io.close();
      seatEvents.attach(null);
    }
  });
});
