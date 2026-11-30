import type { SeatCategory } from '@/features/admin/seat-maps/types';

export type SeatStatus = 'available' | 'held' | 'booked';

export interface EventSeat {
  id: string;
  row: number;
  col: number;
  rowLabel: string;
  number: number;
  label: string;
  category: SeatCategory;
  price: number;
  status: SeatStatus;
  heldByMe: boolean;
  holdExpiresAt?: number;
}

/** GET /api/events/:id/seats */
export interface SeatAvailability {
  eventId: string;
  title: string;
  startsAt: string;
  stageLabel: string;
  rows: number;
  cols: number;
  prices: Partial<Record<SeatCategory, number>>;
  seats: EventSeat[];
  myHold: { seatIds: string[]; expiresAt: number } | null;
  holdSeconds: number;
  maxSeatsPerUser: number;
  open: boolean;
}

/** Socket.IO 'seat:update' (backend realtime/seatEvents.ts) */
export interface SeatUpdate {
  eventId: string;
  seatId: string;
  status: 'available' | 'held' | 'expired' | 'confirmed' | 'cancelled';
  userId?: string;
  holdExpiresAt?: number;
}
