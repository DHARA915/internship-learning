import type { SeatCategory } from './seatMap.model.js';

/** Status of a seat for one event, as the seat picker shows it. */
export type SeatAvailabilityStatus = 'available' | 'held' | 'booked';

/** Cached form (internal): includes who holds each seat. */
export interface CachedSeat {
  id: string;
  row: number;
  col: number;
  rowLabel: string;
  number: number;
  label: string;
  category: SeatCategory;
  price: number;
  status: SeatAvailabilityStatus;
  holderId?: string;
  holdExpiresAt?: number;
}

export interface CachedAvailability {
  eventId: string;
  title: string;
  startsAt: string;
  stageLabel: string;
  rows: number;
  cols: number;
  prices: Partial<Record<SeatCategory, number>>;
  seats: CachedSeat[];
}

/** Sent to a client: holder ids are replaced by `heldByMe`. */
export type PublicSeat = Omit<CachedSeat, 'holderId'> & { heldByMe: boolean };

export interface SeatAvailability extends Omit<CachedAvailability, 'seats'> {
  seats: PublicSeat[];
  /** the signed-in user's current holds for this event (one shared expiry) */
  myHold: { seatIds: string[]; expiresAt: number } | null;
  holdSeconds: number;
  maxSeatsPerUser: number;
  /** false once the event has started: seats can no longer be selected */
  open: boolean;
}
