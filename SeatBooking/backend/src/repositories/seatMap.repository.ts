import type { PoolClient } from 'pg';
import pool, { withTransaction } from '../config/db.js';
import type { SeatCategory, SeatMapRow, SeatRow } from '../models/seatMap.model.js';
import AppError from '../utils/AppError.js';

/** Everything the repository needs to write a layout (labels already computed by the service). */
export interface SeatMapWrite {
  venueId: string;
  name: string;
  stageLabel: string;
  rows: number;
  cols: number;
  seats: { row: number; col: number; rowLabel: string; seatNumber: number; label: string; category: SeatCategory }[];
}

// seat_maps + venue + seat counts in one query (no N+1)
const SELECT_SUMMARY = `
  SELECT m.id, m.venue_id, v.name AS venue_name, v.city AS venue_city,
         m.name, m.stage_label, m.rows_count, m.cols_count, m.created_at, m.updated_at,
         COALESCE(c.seat_count, 0)::int AS seat_count,
         COALESCE(c.category_counts, '{}'::jsonb) AS category_counts
  FROM seat_maps m
  JOIN venues v ON v.id = m.venue_id
  LEFT JOIN LATERAL (
    SELECT sum(n) AS seat_count, jsonb_object_agg(category, n) AS category_counts
    FROM (SELECT category, count(*)::int AS n FROM seats WHERE seat_map_id = m.id GROUP BY category) per_category
  ) c ON true`;

type PgError = { code?: string; constraint?: string };

/** Turns database constraint errors into clear API errors. */
function translate(err: unknown): never {
  const { code, constraint } = err as PgError;
  if (code === '23505' && constraint === 'seat_maps_venue_name_lower_uq') {
    throw AppError.conflict('A seat map with this name already exists for this venue');
  }
  if (code === '23503' && constraint === 'seat_maps_venue_id_fkey') {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR', [{ field: 'venueId', message: 'Venue not found' }]);
  }
  if (code === '23503') {
    // seats are referenced by event bookings (later modules)
    throw AppError.conflict('This seat map is used by events, so its layout cannot be changed or deleted');
  }
  throw err;
}

/** One INSERT for all seats (arrays + unnest), instead of one query per seat. */
async function insertSeats(client: PoolClient, seatMapId: string, seats: SeatMapWrite['seats']) {
  await client.query(
    `INSERT INTO seats (seat_map_id, row_index, col_index, row_label, seat_number, label, category)
     SELECT $1, * FROM unnest($2::smallint[], $3::smallint[], $4::varchar[], $5::smallint[], $6::varchar[], $7::seat_category[])`,
    [
      seatMapId,
      seats.map((s) => s.row),
      seats.map((s) => s.col),
      seats.map((s) => s.rowLabel),
      seats.map((s) => s.seatNumber),
      seats.map((s) => s.label),
      seats.map((s) => s.category),
    ],
  );
}

const findSummary = async (db: Pick<PoolClient, 'query'>, id: string) =>
  (await db.query<SeatMapRow>(`${SELECT_SUMMARY} WHERE m.id = $1`, [id])).rows[0];

export const seatMapRepository = {
  async findAll(filter: { venueId?: string } = {}): Promise<SeatMapRow[]> {
    const where = filter.venueId ? 'WHERE m.venue_id = $1' : '';
    const { rows } = await pool.query<SeatMapRow>(
      `${SELECT_SUMMARY} ${where} ORDER BY lower(v.name), lower(m.name)`,
      filter.venueId ? [filter.venueId] : [],
    );
    return rows;
  },

  findById: (id: string): Promise<SeatMapRow | undefined> => findSummary(pool, id),

  async findSeats(seatMapId: string): Promise<SeatRow[]> {
    const { rows } = await pool.query<SeatRow>(
      `SELECT id, row_index, col_index, row_label, seat_number, label, category
       FROM seats WHERE seat_map_id = $1 ORDER BY row_index, col_index`,
      [seatMapId],
    );
    return rows;
  },

  /** Seat map + all its seats in ONE transaction: either everything is saved or nothing. */
  async create(data: SeatMapWrite): Promise<SeatMapRow> {
    try {
      return await withTransaction(async (client) => {
        const { rows } = await client.query<{ id: string }>(
          `INSERT INTO seat_maps (venue_id, name, stage_label, rows_count, cols_count) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [data.venueId, data.name, data.stageLabel, data.rows, data.cols],
        );
        const id = rows[0]!.id;
        await insertSeats(client, id, data.seats);
        return (await findSummary(client, id))!;
      });
    } catch (err) {
      translate(err);
    }
  },

  /**
   * Replaces the whole layout atomically. The seat map row is locked (FOR UPDATE) first, so two
   * admins saving the same map at the same moment are applied one after the other, never mixed.
   * Returns undefined when the seat map does not exist.
   */
  async replace(id: string, data: SeatMapWrite): Promise<SeatMapRow | undefined> {
    try {
      return await withTransaction(async (client) => {
        const locked = await client.query('SELECT id FROM seat_maps WHERE id = $1 FOR UPDATE', [id]);
        if (locked.rowCount === 0) return undefined;

        await client.query(
          `UPDATE seat_maps SET venue_id = $1, name = $2, stage_label = $3, rows_count = $4, cols_count = $5 WHERE id = $6`,
          [data.venueId, data.name, data.stageLabel, data.rows, data.cols, id],
        );
        await client.query('DELETE FROM seats WHERE seat_map_id = $1', [id]);
        await insertSeats(client, id, data.seats);
        return findSummary(client, id);
      });
    } catch (err) {
      translate(err);
    }
  },

  /** Returns false when the seat map does not exist. Its seats are removed by ON DELETE CASCADE. */
  async remove(id: string): Promise<boolean> {
    try {
      const { rowCount } = await pool.query('DELETE FROM seat_maps WHERE id = $1', [id]);
      return (rowCount ?? 0) > 0;
    } catch (err) {
      translate(err);
    }
  },
};

export default seatMapRepository;
