import pool from '../config/db.js';
import type { EventStatus } from '../models/event.model.js';
import type { SeatCategory } from '../models/seatMap.model.js';

export type EventSeatStatus = 'available' | 'booked';

/** What the seat picker needs about the event and its hall. */
export interface EventForSeatsRow {
  id: string;
  title: string;
  status: EventStatus;
  starts_at: Date;
  ends_at: Date;
  stage_label: string;
  rows_count: number;
  cols_count: number;
  prices: Partial<Record<SeatCategory, number | string>>;
}

export interface EventSeatRow {
  id: string; // event_seats.id: the id used to hold / book a seat of this event
  row_index: number;
  col_index: number;
  row_label: string;
  seat_number: number;
  label: string;
  category: SeatCategory;
  status: EventSeatStatus;
}

export const eventSeatRepository = {
  async findEvent(eventId: string): Promise<EventForSeatsRow | undefined> {
    const { rows } = await pool.query<EventForSeatsRow>(
      `SELECT e.id, e.title, e.status, e.starts_at, e.ends_at, sm.stage_label, sm.rows_count, sm.cols_count,
              COALESCE((SELECT jsonb_object_agg(category, price) FROM event_prices WHERE event_id = e.id), '{}'::jsonb) AS prices
       FROM events e JOIN seat_maps sm ON sm.id = e.seat_map_id
       WHERE e.id = $1`,
      [eventId],
    );
    return rows[0];
  },

  async findSeats(eventId: string): Promise<EventSeatRow[]> {
    const { rows } = await pool.query<EventSeatRow>(
      `SELECT es.id, s.row_index, s.col_index, s.row_label, s.seat_number, s.label, s.category, es.status
       FROM event_seats es JOIN seats s ON s.id = es.seat_id
       WHERE es.event_id = $1
       ORDER BY s.row_index, s.col_index`,
      [eventId],
    );
    return rows;
  },

  async findSeat(eventId: string, eventSeatId: string): Promise<Pick<EventSeatRow, 'id' | 'label' | 'status'> | undefined> {
    const { rows } = await pool.query<Pick<EventSeatRow, 'id' | 'label' | 'status'>>(
      `SELECT es.id, s.label, es.status FROM event_seats es JOIN seats s ON s.id = es.seat_id
       WHERE es.event_id = $1 AND es.id = $2`,
      [eventId, eventSeatId],
    );
    return rows[0];
  },
};

export default eventSeatRepository;
