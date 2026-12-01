import pool from '../config/db.js';
import type { SeatCategory } from '../models/seatMap.model.js';

/**
 * Read-only figures for the admin dashboard. Every "in range" figure counts bookings MADE in the
 * last `days` days (by reservations.created_at); event figures (occupancy) are about upcoming events.
 * Revenue = confirmed bookings only. Days are calendar days in the viewer's time zone (`tz`).
 */
export interface Range { days: number; tz: string }

export const dashboardRepository = {
  async summary({ days }: Range) {
    const { rows } = await pool.query<{
      bookings: number; seats: number; revenue: string; cancelled: number; cancelled_by_event: number;
      prev_revenue: string; prev_bookings: number;
    }>(
      `SELECT
         count(*) FILTER (WHERE r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1))::int AS bookings,
         COALESCE(sum(r.seat_count) FILTER (WHERE r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1)), 0)::int AS seats,
         COALESCE(sum(r.total_amount) FILTER (WHERE r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1)), 0) AS revenue,
         count(*) FILTER (WHERE r.status = 'cancelled' AND r.created_at >= now() - make_interval(days => $1))::int AS cancelled,
         count(*) FILTER (WHERE r.status = 'cancelled' AND r.cancelled_by = 'event' AND r.created_at >= now() - make_interval(days => $1))::int AS cancelled_by_event,
         -- the period before, for the "vs previous period" deltas
         COALESCE(sum(r.total_amount) FILTER (WHERE r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1 * 2)
                                              AND r.created_at < now() - make_interval(days => $1)), 0) AS prev_revenue,
         count(*) FILTER (WHERE r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1 * 2)
                          AND r.created_at < now() - make_interval(days => $1))::int AS prev_bookings
       FROM reservations r`,
      [days],
    );
    return rows[0]!;
  },

  /** One row per calendar day (zeros included) in the viewer's time zone. */
  async revenueByDay({ days, tz }: Range) {
    const { rows } = await pool.query<{ day: string; revenue: string; bookings: number; seats: number }>(
      `WITH days AS (
         SELECT generate_series((now() AT TIME ZONE $2)::date - ($1 - 1), (now() AT TIME ZONE $2)::date, interval '1 day')::date AS day
       )
       SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
              COALESCE(sum(r.total_amount), 0) AS revenue,
              count(r.id)::int AS bookings,
              COALESCE(sum(r.seat_count), 0)::int AS seats
       FROM days d
       LEFT JOIN reservations r ON r.status = 'confirmed' AND (r.created_at AT TIME ZONE $2)::date = d.day
       GROUP BY d.day ORDER BY d.day`,
      [days, tz],
    );
    return rows;
  },

  /** Tickets sold per seat category (confirmed, in range). */
  async seatsByCategory({ days }: Range) {
    const { rows } = await pool.query<{ category: SeatCategory; seats: number; revenue: string }>(
      `SELECT rs.category, count(*)::int AS seats, sum(rs.price) AS revenue
       FROM reservation_seats rs JOIN reservations r ON r.id = rs.reservation_id
       WHERE rs.active AND r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1)
       GROUP BY rs.category`,
      [days],
    );
    return rows;
  },

  /** Revenue per venue (confirmed, in range), highest first. */
  async revenueByVenue({ days }: Range) {
    const { rows } = await pool.query<{ venue_id: string; name: string; city: string; revenue: string; seats: number }>(
      `SELECT v.id AS venue_id, v.name, v.city, sum(r.total_amount) AS revenue, sum(r.seat_count)::int AS seats
       FROM reservations r
       JOIN events e ON e.id = r.event_id
       JOIN seat_maps sm ON sm.id = e.seat_map_id
       JOIN venues v ON v.id = sm.venue_id
       WHERE r.status = 'confirmed' AND r.created_at >= now() - make_interval(days => $1)
       GROUP BY v.id ORDER BY sum(r.total_amount) DESC, v.name
       LIMIT 8`,
      [days],
    );
    return rows;
  },

  /** Published events that have not ended: how full they are (not limited by the date range). */
  async upcomingEvents(limit = 8) {
    const { rows } = await pool.query<{
      id: string; title: string; starts_at: Date; venue_name: string; venue_city: string; seat_map_name: string;
      total_seats: number; booked_seats: number; revenue: string;
    }>(
      `SELECT e.id, e.title, e.starts_at, v.name AS venue_name, v.city AS venue_city, sm.name AS seat_map_name,
              (SELECT count(*) FROM event_seats es WHERE es.event_id = e.id)::int AS total_seats,
              (SELECT count(*) FROM event_seats es WHERE es.event_id = e.id AND es.status = 'booked')::int AS booked_seats,
              COALESCE((SELECT sum(total_amount) FROM reservations r WHERE r.event_id = e.id AND r.status = 'confirmed'), 0) AS revenue
       FROM events e
       JOIN seat_maps sm ON sm.id = e.seat_map_id
       JOIN venues v ON v.id = sm.venue_id
       WHERE e.status = 'published' AND e.ends_at > now()
       ORDER BY e.starts_at
       LIMIT $1`,
      [limit],
    );
    return rows;
  },

  /** Counts for the event tiles. */
  async eventCounts() {
    const { rows } = await pool.query<{ upcoming: number; drafts: number; total_seats: number; booked_seats: number }>(
      `SELECT
         count(*) FILTER (WHERE e.status = 'published' AND e.ends_at > now())::int AS upcoming,
         count(*) FILTER (WHERE e.status = 'draft')::int AS drafts,
         COALESCE(sum(s.total) FILTER (WHERE e.status = 'published' AND e.ends_at > now()), 0)::int AS total_seats,
         COALESCE(sum(s.booked) FILTER (WHERE e.status = 'published' AND e.ends_at > now()), 0)::int AS booked_seats
       FROM events e
       LEFT JOIN LATERAL (
         SELECT count(*) AS total, count(*) FILTER (WHERE status = 'booked') AS booked FROM event_seats WHERE event_id = e.id
       ) s ON true`,
    );
    return rows[0]!;
  },

  /** The latest bookings (any status). */
  async recentBookings(limit = 6) {
    const { rows } = await pool.query<{
      id: string; code: string; status: 'confirmed' | 'cancelled'; seat_count: number; total_amount: string; created_at: Date;
      user_name: string; event_title: string;
    }>(
      `SELECT r.id, r.code, r.status, r.seat_count, r.total_amount, r.created_at, u.name AS user_name, e.title AS event_title
       FROM reservations r JOIN users u ON u.id = r.user_id JOIN events e ON e.id = r.event_id
       ORDER BY r.created_at DESC LIMIT $1`,
      [limit],
    );
    return rows;
  },
};

export default dashboardRepository;
