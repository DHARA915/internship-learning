import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import pool from '../src/config/db.js';
import redis from '../src/config/redis.js';
import holdExpiryQueue from '../src/queues/holdExpiry.queue.js';
import { signAccessToken } from '../src/utils/jwt.js';

const admin = { Authorization: `Bearer ${signAccessToken({ sub: randomUUID(), role: 'admin' })}` };
const as = (userId: string) => ({ Authorization: `Bearer ${signAccessToken({ sub: userId, role: 'user' })}` });

let alice: string;
let bob: string;
let eventId: string;
let seat: Record<string, string>; // row A regular 200, B premium 300, C vip 500

const dashboard = (query = '') => request(app).get(`/api/admin/dashboard${query}`).set(admin);
const holdAndBook = async (userId: string, labels: string[]) => {
  for (const l of labels) await request(app).post(`/api/events/${eventId}/holds`).set(as(userId)).send({ seatId: seat[l] });
  return (await request(app).post('/api/bookings').set(as(userId)).send({ eventId, seatIds: labels.map((l) => seat[l]) })).body.booking;
};
/** Pretends a booking was made `days` days ago. */
const backdate = (bookingId: string, days: number) =>
  pool.query(`UPDATE reservations SET created_at = now() - make_interval(days => $2) WHERE id = $1`, [bookingId, days]);

beforeEach(async () => {
  await pool.query('TRUNCATE venues, users CASCADE');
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
  // one draft too
  await request(app).post('/api/admin/events').set(admin).send({
    seatMapId: map.body.seatMap.id, title: 'Draft show', startsAt: new Date(Date.now() + 9 * 864e5).toISOString(), durationMinutes: 60, prices: { regular: 1, premium: 1, vip: 1 },
  });
  const seats = (await request(app).get(`/api/events/${eventId}/seats`)).body.seats as { id: string; label: string }[];
  seat = Object.fromEntries(seats.map((s) => [s.label, s.id]));
});

afterAll(async () => {
  await holdExpiryQueue.close();
  await pool.end();
  redis?.disconnect();
});

describe('GET /api/admin/dashboard', () => {
  it('admin only; validates days and tz', async () => {
    expect((await request(app).get('/api/admin/dashboard')).status).toBe(401);
    expect((await request(app).get('/api/admin/dashboard').set(as(alice))).status).toBe(403);
    expect((await dashboard('?days=14')).status).toBe(400);
    expect((await dashboard('?tz=Mars/Base')).status).toBe(400);
    expect((await dashboard('?days=7&tz=Asia/Kolkata')).status).toBe(200);
  });

  it('empty: zeros everywhere, one row per day, all four categories', async () => {
    const d = (await dashboard('?days=7')).body.dashboard;
    expect(d.kpis).toMatchObject({ revenue: 0, bookings: 0, seatsSold: 0, cancelled: 0, revenueChange: null, upcomingEvents: 1, draftEvents: 1, occupancy: 0, upcomingSeats: 15 });
    expect(d.revenueByDay).toHaveLength(7);
    expect(d.seatsByCategory.map((c: { category: string }) => c.category)).toEqual(['regular', 'premium', 'vip', 'accessible']);
    expect(d.recentBookings).toEqual([]);
  });

  it('counts confirmed bookings only; cancelled ones are counted separately', async () => {
    await holdAndBook(alice, ['A1', 'C1']); // 700
    await holdAndBook(bob, ['B1', 'B2']); // 600
    const cancelled = await holdAndBook(bob, ['A5']); // 200, then cancelled
    await request(app).post(`/api/bookings/${cancelled.id}/cancel`).set(as(bob));

    const d = (await dashboard('?days=30')).body.dashboard;
    expect(d.kpis).toMatchObject({ revenue: 1300, bookings: 2, seatsSold: 4, cancelled: 1, cancelledByEvent: 0, averageOrder: 650, upcomingBooked: 4 });
    expect(d.kpis.occupancy).toBeCloseTo((4 / 15) * 100, 1);
    expect(d.revenueByDay.at(-1)).toMatchObject({ revenue: 1300, bookings: 2, seats: 4 }); // today
    expect(d.revenueByDay.reduce((s: number, x: { revenue: number }) => s + x.revenue, 0)).toBe(1300);
    expect(d.seatsByCategory).toEqual([
      { category: 'regular', seats: 1, revenue: 200 },
      { category: 'premium', seats: 2, revenue: 600 },
      { category: 'vip', seats: 1, revenue: 500 },
      { category: 'accessible', seats: 0, revenue: 0 },
    ]);
    expect(d.revenueByVenue).toEqual([expect.objectContaining({ name: 'PVR Icon', city: 'Mumbai', revenue: 1300, seats: 4 })]);
    expect(d.upcomingEvents).toEqual([expect.objectContaining({ title: 'Dune', totalSeats: 15, bookedSeats: 4, revenue: 1300 })]);
    expect(d.recentBookings).toHaveLength(3);
    expect(d.recentBookings[0]).toMatchObject({ status: 'cancelled', customer: 'Bob', event: 'Dune' }); // newest first
  });

  it('the range decides which bookings count; the change compares with the period before', async () => {
    const today = await holdAndBook(alice, ['A1']); // 200, today
    const tenDaysAgo = await holdAndBook(alice, ['A2']); // 200
    const fortyDaysAgo = await holdAndBook(bob, ['C1']); // 500
    await backdate(tenDaysAgo.id, 10);
    await backdate(fortyDaysAgo.id, 40);
    expect(today).toBeTruthy();

    const week = (await dashboard('?days=7')).body.dashboard;
    expect(week.kpis).toMatchObject({ revenue: 200, bookings: 1 });
    expect(week.kpis.revenueChange).toBe(0); // 200 now vs 200 in the 7 days before (the 10-day-old booking)

    const month = (await dashboard('?days=30')).body.dashboard;
    expect(month.kpis).toMatchObject({ revenue: 400, bookings: 2 });
    expect(month.kpis.revenueChange).toBe(-20); // 400 vs 500 (30-60 days ago)
    expect(month.revenueByDay).toHaveLength(30);
    expect(month.revenueByDay.filter((d: { revenue: number }) => d.revenue > 0)).toHaveLength(2);

    const quarter = (await dashboard('?days=90')).body.dashboard;
    expect(quarter.kpis).toMatchObject({ revenue: 900, bookings: 3, revenueChange: null }); // nothing before
  });

  it('an event cancelled by the admin shows as cancelled by event, and frees its seats', async () => {
    await holdAndBook(alice, ['A1', 'A2']);
    await request(app).post(`/api/admin/events/${eventId}/cancel`).set(admin);
    const d = (await dashboard()).body.dashboard;
    expect(d.kpis).toMatchObject({ revenue: 0, bookings: 0, cancelled: 1, cancelledByEvent: 1, upcomingEvents: 0, occupancy: 0 });
    expect(d.upcomingEvents).toEqual([]);
  });
});
