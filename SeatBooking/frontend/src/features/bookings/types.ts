import type { SeatCategory } from '@/features/admin/seat-maps/types';
import type { EventStatus } from '@/features/events/types';

export type BookingStatus = 'confirmed' | 'cancelled';

/** A reservation (backend models/reservation.model.ts). */
export interface Booking {
  id: string;
  /** shown on the ticket, e.g. "SB-7K2M9Q" */
  code: string;
  status: BookingStatus;
  seatCount: number;
  totalAmount: number;
  seats: { eventSeatId: string; label: string; category: SeatCategory; price: number }[];
  event: {
    id: string;
    title: string;
    imageUrl: string | null;
    status: EventStatus;
    startsAt: string;
    endsAt: string;
    venue: { name: string; city: string };
    seatMap: { name: string };
  };
  user: { id: string; name: string; email: string };
  /** confirmed and the event has not started */
  canCancel: boolean;
  createdAt: string;
  cancelledAt: string | null;
  /** 'user' = you cancelled, 'event' = the event was cancelled */
  cancelledBy: 'user' | 'event' | null;
}
