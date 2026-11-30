import type { SeatCategory } from '@/features/admin/seat-maps/types';

export type EventStatus = 'draft' | 'published' | 'cancelled';

/** Same shape from the public (/api/events) and the admin (/api/admin/events) API. */
export interface Event {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  status: EventStatus;
  isPast: boolean;
  venue: { id: string; name: string; city: string; address: string | null };
  seatMap: { id: string; name: string };
  /** price per seat category used in the hall */
  prices: Partial<Record<SeatCategory, number>>;
  minPrice: number | null;
  totalSeats: number;
  bookedSeats: number;
  availableSeats: number;
  publishedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** What the admin form sends (create and update). */
export interface EventInput {
  seatMapId: string;
  title: string;
  description: string;
  imageUrl: string;
  /** ISO date-time with timezone */
  startsAt: string;
  durationMinutes: number;
  prices: Partial<Record<SeatCategory, number>>;
}
