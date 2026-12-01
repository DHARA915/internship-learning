import { randomInt } from 'node:crypto';
import { env } from '../config/env.js';
import { toReservation, type Reservation } from '../models/reservation.model.js';
import type { Role } from '../models/user.model.js';
import eventSeatRepository from '../repositories/eventSeat.repository.js';
import reservationRepository from '../repositories/reservation.repository.js';
import holdStore from '../stores/holdStore.js';
import AppError from '../utils/AppError.js';
import type { AdminReservationQuery, CreateBookingInput } from '../validators/booking.validator.js';
import seatService from './seat.service.js';

const notFound = () => AppError.notFound('Booking not found');

// no 0/O, 1/I/L: easy to read out at the counter
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => `SB-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

export const bookingService = {
  /**
   * Books the seats the user holds:
   *  1. every seat must be held by this user right now (Redis) - otherwise 409, select again
   *  2. Postgres transaction with row locks creates the reservation (reservation.repository.create)
   *  3. the holds are used up and everyone sees the seats as booked
   */
  async confirm(userId: string, input: CreateBookingInput): Promise<Reservation> {
    if (input.seatIds.length > env.MAX_SEATS_PER_USER) throw AppError.badRequest(`You can book at most ${env.MAX_SEATS_PER_USER} seats`);

    const event = await eventSeatRepository.findEvent(input.eventId);
    if (!event || event.status !== 'published') throw AppError.notFound('Event not found');

    const holds = await holdStore.getMany(input.eventId, input.seatIds);
    const now = Date.now();
    const notHeld = input.seatIds.filter((id) => {
      const h = holds.get(id);
      return !h || h.userId !== userId || h.expiresAt <= now;
    });
    if (notHeld.length) {
      throw AppError.conflict(
        notHeld.length === input.seatIds.length
          ? 'Your seat hold has expired. Please select your seats again.'
          : `${notHeld.length} of your seats are no longer held for you. Please select them again.`,
      );
    }

    let reservationId: string | undefined;
    for (let attempt = 0; !reservationId; attempt++) {
      try {
        reservationId = await reservationRepository.create({ code: newCode(), eventId: input.eventId, userId, seatIds: input.seatIds });
      } catch (err) {
        // the 6-character code is random: on the (very rare) collision just try another one
        const pg = err as { code?: string; constraint?: string };
        if (pg.code === '23505' && pg.constraint === 'reservations_code_key' && attempt < 3) continue;
        throw err;
      }
    }

    await seatService.seatsBooked(input.eventId, userId, input.seatIds);
    return toReservation((await reservationRepository.findById(reservationId))!);
  },

  async listMine(userId: string): Promise<Reservation[]> {
    const now = Date.now();
    return (await reservationRepository.findByUser(userId)).map((r) => toReservation(r, now));
  },

  /** Users see their own bookings only (someone else's is a 404, not a 403: ids are not revealed). Admins see all. */
  async get(id: string, viewer: { id: string; role: Role }): Promise<Reservation> {
    const row = await reservationRepository.findById(id);
    if (!row || (viewer.role !== 'admin' && row.user_id !== viewer.id)) throw notFound();
    return toReservation(row);
  },

  /** The customer cancels a confirmed booking before the event starts. Seats become available again. */
  async cancel(id: string, userId: string): Promise<Reservation> {
    const result = await reservationRepository.cancel(id, (r) => {
      if (r.user_id !== userId) throw notFound();
      if (r.status === 'cancelled') throw AppError.conflict('This booking is already cancelled');
      if (r.starts_at.getTime() <= Date.now()) throw AppError.conflict('The event has started, so this booking can no longer be cancelled');
    });
    if (!result) throw notFound();
    await seatService.seatsFreed(result.eventId, result.seatIds);
    return toReservation((await reservationRepository.findById(id))!);
  },

  /** Admin: every booking, newest first. */
  async listAll(filter: AdminReservationQuery = {}): Promise<Reservation[]> {
    const now = Date.now();
    return (await reservationRepository.findAll(filter)).map((r) => toReservation(r, now));
  },

  /** Called when an admin cancels the event. */
  async cancelAllForEvent(eventId: string): Promise<number> {
    const seatIds = await reservationRepository.cancelAllForEvent(eventId);
    if (seatIds.length) await seatService.seatsFreed(eventId, seatIds);
    return seatIds.length;
  },
};

export default bookingService;
