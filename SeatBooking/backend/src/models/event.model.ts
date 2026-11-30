import type { SeatCategory } from './seatMap.model.js';

export const EVENT_STATUSES = ['draft', 'published', 'cancelled'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

/** Duration limits in minutes (validator + UI). */
export const EVENT_LIMITS = { minDuration: 15, maxDuration: 720, maxPrice: 100000 } as const;

/** events row + hall, venue, prices and seat counts (joined by the repository). */
export interface EventRow {
  id: string;
  seat_map_id: string;
  seat_map_name: string;
  venue_id: string;
  venue_name: string;
  venue_city: string;
  venue_address: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  starts_at: Date;
  ends_at: Date;
  status: EventStatus;
  prices: Partial<Record<SeatCategory, number>>;
  total_seats: number;
  booked_seats: number;
  published_at: Date | null;
  cancelled_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

/** Shape sent to clients (camelCase). */
export interface Event {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  startsAt: Date;
  endsAt: Date;
  durationMinutes: number;
  status: EventStatus;
  /** true once the event has ended */
  isPast: boolean;
  venue: { id: string; name: string; city: string; address: string | null };
  seatMap: { id: string; name: string };
  /** price per seat category used in the hall, e.g. { regular: 250, vip: 600 } */
  prices: Partial<Record<SeatCategory, number>>;
  minPrice: number | null;
  totalSeats: number;
  bookedSeats: number;
  availableSeats: number;
  publishedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const toEvent = (r: EventRow, now = new Date()): Event => {
  const prices = Object.fromEntries(Object.entries(r.prices).map(([k, v]) => [k, Number(v)])) as Event['prices'];
  const values = Object.values(prices) as number[];
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    imageUrl: r.image_url,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    durationMinutes: Math.round((r.ends_at.getTime() - r.starts_at.getTime()) / 60000),
    status: r.status,
    isPast: r.ends_at.getTime() <= now.getTime(),
    venue: { id: r.venue_id, name: r.venue_name, city: r.venue_city, address: r.venue_address },
    seatMap: { id: r.seat_map_id, name: r.seat_map_name },
    prices,
    minPrice: values.length ? Math.min(...values) : null,
    totalSeats: r.total_seats,
    bookedSeats: r.booked_seats,
    availableSeats: r.total_seats - r.booked_seats,
    publishedAt: r.published_at,
    cancelledAt: r.cancelled_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};
