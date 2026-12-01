import type { EventStatus } from './event.model.js';
import type { SeatCategory } from './seatMap.model.js';

export type ReservationStatus = 'confirmed' | 'cancelled';

/** reservations row + event, venue, user and seats (joined by the repository). */
export interface ReservationRow {
  id: string;
  code: string;
  status: ReservationStatus;
  seat_count: number;
  total_amount: string; // numeric comes back as text
  cancelled_at: Date | null;
  cancelled_by: 'user' | 'event' | null;
  created_at: Date;
  event_id: string;
  event_title: string;
  event_image_url: string | null;
  event_status: EventStatus;
  starts_at: Date;
  ends_at: Date;
  venue_name: string;
  venue_city: string;
  seat_map_name: string;
  user_id: string;
  user_name: string;
  user_email: string;
  seats: { eventSeatId: string; label: string; category: SeatCategory; price: number | string }[];
}

/** Shape sent to clients (camelCase). */
export interface Reservation {
  id: string;
  code: string;
  status: ReservationStatus;
  seatCount: number;
  totalAmount: number;
  seats: { eventSeatId: string; label: string; category: SeatCategory; price: number }[];
  event: {
    id: string;
    title: string;
    imageUrl: string | null;
    status: EventStatus;
    startsAt: Date;
    endsAt: Date;
    venue: { name: string; city: string };
    seatMap: { name: string };
  };
  user: { id: string; name: string; email: string };
  /** a confirmed booking can be cancelled until the event starts */
  canCancel: boolean;
  createdAt: Date;
  cancelledAt: Date | null;
  cancelledBy: 'user' | 'event' | null;
}

export const toReservation = (r: ReservationRow, now = Date.now()): Reservation => ({
  id: r.id,
  code: r.code,
  status: r.status,
  seatCount: r.seat_count,
  totalAmount: Number(r.total_amount),
  seats: r.seats.map((s) => ({ ...s, price: Number(s.price) })),
  event: {
    id: r.event_id,
    title: r.event_title,
    imageUrl: r.event_image_url,
    status: r.event_status,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    venue: { name: r.venue_name, city: r.venue_city },
    seatMap: { name: r.seat_map_name },
  },
  user: { id: r.user_id, name: r.user_name, email: r.user_email },
  canCancel: r.status === 'confirmed' && r.starts_at.getTime() > now,
  createdAt: r.created_at,
  cancelledAt: r.cancelled_at,
  cancelledBy: r.cancelled_by,
});
