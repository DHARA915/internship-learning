import type { Server } from 'socket.io';

/**
 * Seat status changes sent to everyone viewing an event (Socket.IO room `event:<eventId>`).
 *   available  - a hold was released by its user
 *   held       - someone selected the seat (holdExpiresAt tells when it is released again)
 *   expired    - a hold ran out (the seat is available again)
 *   confirmed  - the seat was booked (booking module)
 *   cancelled  - a booking was cancelled (booking module)
 */
export type SeatUpdateStatus = 'available' | 'held' | 'expired' | 'confirmed' | 'cancelled';

export interface SeatUpdate {
  eventId: string;
  seatId: string;
  status: SeatUpdateStatus;
  /** who holds it; clients compare with their own id to show "yours" */
  userId?: string;
  holdExpiresAt?: number;
}

export const eventRoom = (eventId: string) => `event:${eventId}`;

let io: Server | null = null;
const listeners = new Set<(u: SeatUpdate) => void>();

export const seatEvents = {
  /** Called once at startup by realtime/socket.ts. */
  attach(server: Server | null) {
    io = server;
  },

  emit(update: SeatUpdate) {
    io?.to(eventRoom(update.eventId)).emit('seat:update', update);
    for (const fn of listeners) fn(update);
  },

  /** The whole event changed (cancelled, rescheduled, prices): clients should reload it. */
  emitEventChanged(eventId: string, reason: 'updated' | 'cancelled') {
    io?.to(eventRoom(eventId)).emit('event:changed', { eventId, reason });
  },

  /** In-process listener (used by tests). Returns an unsubscribe function. */
  subscribe(fn: (u: SeatUpdate) => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export default seatEvents;
