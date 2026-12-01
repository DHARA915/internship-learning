import type { PoolClient } from 'pg';
import pool, { withTransaction } from '../config/db.js';
import type { EventRow, EventStatus } from '../models/event.model.js';
import type { SeatCategory } from '../models/seatMap.model.js';
import AppError from '../utils/AppError.js';

/** What the repository writes (the service has already checked prices and times). */
export interface EventWrite {
  seatMapId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  startsAt: Date;
  endsAt: Date;
  prices: Partial<Record<SeatCategory, number>>;
}

type Db = Pick<PoolClient, 'query'>;
type PgError = { code?: string; constraint?: string };

// event + hall + venue + prices + seat counts in one query (no N+1)
const SELECT_EVENT = `
  SELECT e.id, e.seat_map_id, sm.name AS seat_map_name, sm.venue_id,
         v.name AS venue_name, v.city AS venue_city, v.address AS venue_address,
         e.title, e.description, e.image_url, e.starts_at, e.ends_at, e.status,
         e.published_at, e.cancelled_at, e.created_at, e.updated_at,
         COALESCE(p.prices, '{}'::jsonb) AS prices,
         COALESCE(s.total, 0)::int AS total_seats,
         COALESCE(s.booked, 0)::int AS booked_seats
  FROM events e
  JOIN seat_maps sm ON sm.id = e.seat_map_id
  JOIN venues v ON v.id = sm.venue_id
  LEFT JOIN LATERAL (SELECT jsonb_object_agg(category, price) AS prices FROM event_prices WHERE event_id = e.id) p ON true
  LEFT JOIN LATERAL (
    SELECT count(*) AS total, count(*) FILTER (WHERE status = 'booked') AS booked FROM event_seats WHERE event_id = e.id
  ) s ON true`;

const overlap = () =>
  new AppError(409, 'This hall already has another event at that time', 'CONFLICT', [
    { field: 'startsAt', message: 'This hall already has another event at that time' },
  ]);

/** Turns database constraint errors into clear API errors. */
function translate(err: unknown): never {
  const { code, constraint } = err as PgError;
  if (code === '23P01' && constraint === 'events_no_overlap') throw overlap();
  if (code === '23503' && constraint === 'events_seat_map_id_fkey') {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR', [{ field: 'seatMapId', message: 'Hall not found' }]);
  }
  throw err;
}

const findOne = async (db: Db, id: string) => (await db.query<EventRow>(`${SELECT_EVENT} WHERE e.id = $1`, [id])).rows[0];

/** Replaces the event's prices. */
async function writePrices(db: Db, eventId: string, prices: EventWrite['prices']) {
  const entries = Object.entries(prices);
  await db.query('DELETE FROM event_prices WHERE event_id = $1', [eventId]);
  if (entries.length === 0) return;
  await db.query(
    `INSERT INTO event_prices (event_id, category, price)
     SELECT $1, * FROM unnest($2::seat_category[], $3::numeric[])`,
    [eventId, entries.map(([c]) => c), entries.map(([, p]) => p)],
  );
}

/** This event's own copy of every seat of the hall, all available. */
const copySeats = (db: Db, eventId: string, seatMapId: string) =>
  db.query('INSERT INTO event_seats (event_id, seat_id) SELECT $1, id FROM seats WHERE seat_map_id = $2', [eventId, seatMapId]);

/** Locks the event row (FOR UPDATE) for the rest of the transaction. */
async function lock(db: Db, id: string) {
  const { rows } = await db.query<{ status: EventStatus; seat_map_id: string; starts_at: Date; ends_at: Date; booked: number }>(
    `SELECT status, seat_map_id, starts_at, ends_at,
            -- any reservation, even a cancelled one, is booking history that must stay linked to the event
            (SELECT count(*)::int FROM reservations WHERE event_id = $1) AS booked
     FROM events WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0];
}

export type LockedEvent = NonNullable<Awaited<ReturnType<typeof lock>>>;

export const eventRepository = {
  async findAll(filter: { status?: EventStatus; venueId?: string } = {}): Promise<EventRow[]> {
    const where: string[] = [];
    const values: unknown[] = [];
    if (filter.status) {
      values.push(filter.status);
      where.push(`e.status = $${values.length}`);
    }
    if (filter.venueId) {
      values.push(filter.venueId);
      where.push(`sm.venue_id = $${values.length}`);
    }
    const { rows } = await pool.query<EventRow>(
      `${SELECT_EVENT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY e.starts_at DESC`,
      values,
    );
    return rows;
  },

  /** Published events that have not ended yet, soonest first. */
  async findPublished(filter: { q?: string; city?: string } = {}): Promise<EventRow[]> {
    const where = [`e.status = 'published'`, 'e.ends_at > now()'];
    const values: unknown[] = [];
    if (filter.q) {
      // escape LIKE wildcards so "50%" searches for the text "50%"
      values.push(`%${filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      where.push(`(e.title ILIKE $${values.length} OR v.name ILIKE $${values.length})`);
    }
    if (filter.city) {
      values.push(filter.city);
      where.push(`lower(v.city) = lower($${values.length})`);
    }
    const { rows } = await pool.query<EventRow>(`${SELECT_EVENT} WHERE ${where.join(' AND ')} ORDER BY e.starts_at`, values);
    return rows;
  },

  findById: (id: string): Promise<EventRow | undefined> => findOne(pool, id),

  /** Event + prices + its copy of the hall's seats, all or nothing. */
  async create(data: EventWrite): Promise<EventRow> {
    try {
      return await withTransaction(async (client) => {
        const { rows } = await client.query<{ id: string }>(
          `INSERT INTO events (seat_map_id, title, description, image_url, starts_at, ends_at)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [data.seatMapId, data.title, data.description, data.imageUrl, data.startsAt, data.endsAt],
        );
        const id = rows[0]!.id;
        await writePrices(client, id, data.prices);
        await copySeats(client, id, data.seatMapId);
        return (await findOne(client, id))!;
      });
    } catch (err) {
      translate(err);
    }
  },

  /**
   * Locks the event, lets `check` decide whether the change is allowed (it throws when not),
   * then saves. A new hall means a fresh copy of seats. Undefined when the event does not exist.
   */
  async update(id: string, data: EventWrite, check: (current: LockedEvent) => void): Promise<EventRow | undefined> {
    try {
      return await withTransaction(async (client) => {
        const current = await lock(client, id);
        if (!current) return undefined;
        check(current);

        await client.query(
          `UPDATE events SET seat_map_id = $1, title = $2, description = $3, image_url = $4, starts_at = $5, ends_at = $6 WHERE id = $7`,
          [data.seatMapId, data.title, data.description, data.imageUrl, data.startsAt, data.endsAt, id],
        );
        await writePrices(client, id, data.prices);
        if (current.seat_map_id !== data.seatMapId) {
          await client.query('DELETE FROM event_seats WHERE event_id = $1', [id]);
          await copySeats(client, id, data.seatMapId);
        }
        return findOne(client, id);
      });
    } catch (err) {
      translate(err);
    }
  },

  /** Status change under a row lock; `check` throws when the transition is not allowed. */
  async setStatus(id: string, status: EventStatus, check: (current: LockedEvent) => void): Promise<EventRow | undefined> {
    try {
      return await withTransaction(async (client) => {
        const current = await lock(client, id);
        if (!current) return undefined;
        check(current);
        await client.query(
          // $1 is cast once: Postgres cannot infer one type for a parameter used in several places
          `UPDATE events SET status = $1::event_status,
             published_at = CASE WHEN $1::event_status = 'published' THEN now() ELSE published_at END,
             cancelled_at = CASE WHEN $1::event_status = 'cancelled' THEN now() ELSE cancelled_at END
           WHERE id = $2`,
          [status, id],
        );
        return findOne(client, id);
      });
    } catch (err) {
      translate(err);
    }
  },

  /** False when the event does not exist. Prices and event seats go with it (CASCADE). */
  async remove(id: string, check: (current: LockedEvent) => void): Promise<boolean> {
    return withTransaction(async (client) => {
      const current = await lock(client, id);
      if (!current) return false;
      check(current);
      await client.query('DELETE FROM events WHERE id = $1', [id]);
      return true;
    });
  },
};

export default eventRepository;
