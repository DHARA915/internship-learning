import type { PoolClient } from 'pg';
import pool, { withTransaction } from '../config/db.js';
import type { ReservationRow, ReservationStatus } from '../models/reservation.model.js';
import type { SeatCategory } from '../models/seatMap.model.js';
import AppError from '../utils/AppError.js';

type Db = Pick<PoolClient, 'query'>;
type PgError = { code?: string; constraint?: string };

// reservation + event + venue + hall + user + seats in one query
const SELECT_RESERVATION = `
  SELECT r.id, r.code, r.status, r.seat_count, r.total_amount, r.cancelled_at, r.cancelled_by, r.created_at,
         e.id AS event_id, e.title AS event_title, e.image_url AS event_image_url, e.status AS event_status,
         e.starts_at, e.ends_at, v.name AS venue_name, v.city AS venue_city, sm.name AS seat_map_name,
         u.id AS user_id, u.name AS user_name, u.email AS user_email,
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object('eventSeatId', rs.event_seat_id, 'label', rs.label, 'category', rs.category, 'price', rs.price)
                            ORDER BY s.row_index, s.col_index)
           FROM reservation_seats rs
           JOIN event_seats es ON es.id = rs.event_seat_id
           JOIN seats s ON s.id = es.seat_id
           WHERE rs.reservation_id = r.id
         ), '[]'::jsonb) AS seats
  FROM reservations r
  JOIN events e ON e.id = r.event_id
  JOIN seat_maps sm ON sm.id = e.seat_map_id
  JOIN venues v ON v.id = sm.venue_id
  JOIN users u ON u.id = r.user_id`;

const findOne = async (db: Db, id: string) => (await db.query<ReservationRow>(`${SELECT_RESERVATION} WHERE r.id = $1`, [id])).rows[0];

export interface LockedReservation { id: string; user_id: string; event_id: string; status: ReservationStatus; starts_at: Date }

/** Frees the seats of the given reservations: reservation_seats inactive, event_seats available. Returns the seat ids. */
async function freeSeats(db: Db, reservationIds: string[]): Promise<string[]> {
  if (reservationIds.length === 0) return [];
  const { rows } = await db.query<{ event_seat_id: string }>(
    `UPDATE reservation_seats SET active = false WHERE reservation_id = ANY($1::uuid[]) AND active RETURNING event_seat_id`,
    [reservationIds],
  );
  const seatIds = rows.map((r) => r.event_seat_id);
  if (seatIds.length) await db.query(`UPDATE event_seats SET status = 'available' WHERE id = ANY($1::uuid[])`, [seatIds]);
  return seatIds;
}

export const reservationRepository = {
  /**
   * The booking transaction (pessimistic locking):
   *  1. lock the event row (FOR SHARE): an admin cannot cancel it while we book, and we see its current status
   *  2. lock the seat rows (FOR UPDATE, in id order so two bookings never deadlock)
   *  3. every seat must still be 'available'
   *  4. insert the reservation + its seats (with prices) and mark the seats 'booked'
   * The partial unique index on reservation_seats is the last line of defence against a double booking.
   */
  async create(input: { code: string; eventId: string; userId: string; seatIds: string[] }): Promise<string> {
    try {
      return await withTransaction(async (client) => {
        const event = (
          await client.query<{ status: string; starts_at: Date }>('SELECT status, starts_at FROM events WHERE id = $1 FOR SHARE', [input.eventId])
        ).rows[0];
        if (!event || event.status !== 'published') throw AppError.notFound('Event not found');
        if (event.starts_at.getTime() <= Date.now()) throw AppError.conflict('Booking has closed for this event');

        const { rows: seats } = await client.query<{ id: string; status: string; label: string; category: SeatCategory; price: string | null }>(
          `SELECT es.id, es.status, s.label, s.category, ep.price
           FROM event_seats es
           JOIN seats s ON s.id = es.seat_id
           LEFT JOIN event_prices ep ON ep.event_id = es.event_id AND ep.category = s.category
           WHERE es.event_id = $1 AND es.id = ANY($2::uuid[])
           ORDER BY es.id
           FOR UPDATE OF es`,
          [input.eventId, input.seatIds],
        );
        if (seats.length !== input.seatIds.length) throw AppError.notFound('Seat not found');
        const taken = seats.filter((s) => s.status !== 'available');
        if (taken.length) throw AppError.conflict(`Seat ${taken.map((s) => s.label).join(', ')} has already been booked`);

        const total = seats.reduce((sum, s) => sum + Number(s.price ?? 0), 0);
        const { rows } = await client.query<{ id: string }>(
          `INSERT INTO reservations (code, event_id, user_id, seat_count, total_amount) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [input.code, input.eventId, input.userId, seats.length, total.toFixed(2)],
        );
        const reservationId = rows[0]!.id;
        await client.query(
          `INSERT INTO reservation_seats (reservation_id, event_seat_id, label, category, price)
           SELECT $1, * FROM unnest($2::uuid[], $3::varchar[], $4::seat_category[], $5::numeric[])`,
          [reservationId, seats.map((s) => s.id), seats.map((s) => s.label), seats.map((s) => s.category), seats.map((s) => s.price ?? 0)],
        );
        await client.query(`UPDATE event_seats SET status = 'booked' WHERE id = ANY($1::uuid[])`, [seats.map((s) => s.id)]);
        return reservationId;
      });
    } catch (err) {
      const { code, constraint } = err as PgError;
      if (code === '23505' && constraint === 'reservation_seats_one_active_uq') throw AppError.conflict('One of these seats has already been booked');
      throw err; // a code collision (reservations_code_key) is retried by the service
    }
  },

  findById: (id: string): Promise<ReservationRow | undefined> => findOne(pool, id),

  async findByUser(userId: string): Promise<ReservationRow[]> {
    const { rows } = await pool.query<ReservationRow>(`${SELECT_RESERVATION} WHERE r.user_id = $1 ORDER BY r.created_at DESC`, [userId]);
    return rows;
  },

  /** Every booking (admin), newest first, optionally for one event and/or one status. */
  async findAll(filter: { eventId?: string; status?: ReservationStatus } = {}): Promise<ReservationRow[]> {
    const where: string[] = [];
    const values: unknown[] = [];
    if (filter.eventId) {
      values.push(filter.eventId);
      where.push(`r.event_id = $${values.length}`);
    }
    if (filter.status) {
      values.push(filter.status);
      where.push(`r.status = $${values.length}`);
    }
    const { rows } = await pool.query<ReservationRow>(
      `${SELECT_RESERVATION} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY r.created_at DESC`,
      values,
    );
    return rows;
  },

  /**
   * Cancels one reservation under a row lock; `check` throws when it is not allowed.
   * Returns the event id and the freed seat ids, or undefined when the reservation does not exist.
   */
  async cancel(id: string, check: (r: LockedReservation) => void): Promise<{ eventId: string; seatIds: string[] } | undefined> {
    return withTransaction(async (client) => {
      const locked = (
        await client.query<LockedReservation>(
          `SELECT r.id, r.user_id, r.event_id, r.status, e.starts_at
           FROM reservations r JOIN events e ON e.id = r.event_id WHERE r.id = $1 FOR UPDATE OF r`,
          [id],
        )
      ).rows[0];
      if (!locked) return undefined;
      check(locked);
      await client.query(`UPDATE reservations SET status = 'cancelled', cancelled_at = now(), cancelled_by = 'user' WHERE id = $1`, [id]);
      return { eventId: locked.event_id, seatIds: await freeSeats(client, [id]) };
    });
  },

  /** The event was cancelled: cancel all its confirmed reservations. Returns the freed seat ids. */
  async cancelAllForEvent(eventId: string): Promise<string[]> {
    return withTransaction(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `UPDATE reservations SET status = 'cancelled', cancelled_at = now(), cancelled_by = 'event'
         WHERE event_id = $1 AND status = 'confirmed' RETURNING id`,
        [eventId],
      );
      return freeSeats(client, rows.map((r) => r.id));
    });
  },
};

export default reservationRepository;
