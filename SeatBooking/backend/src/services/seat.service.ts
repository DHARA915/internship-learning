import { env } from '../config/env.js';
import type { CachedAvailability, SeatAvailability } from '../models/seatAvailability.model.js';
import eventSeatRepository, { type EventForSeatsRow } from '../repositories/eventSeat.repository.js';
import seatEvents from '../realtime/seatEvents.js';
import holdExpiryQueue, { type HoldExpiryJob } from '../queues/holdExpiry.queue.js';
import holdStore from '../stores/holdStore.js';
import seatCache from '../stores/seatCache.js';
import AppError from '../utils/AppError.js';

const eventNotFound = () => AppError.notFound('Event not found');

/** Seats can be held until the event starts. */
const isOpen = (e: Pick<EventForSeatsRow, 'status' | 'starts_at'>) => e.status === 'published' && e.starts_at.getTime() > Date.now();

/** Postgres (layout, prices, booked seats) + current holds -> one object, cached until a seat changes. */
async function loadAvailability(eventId: string): Promise<CachedAvailability | null> {
  const cached = await seatCache.get<CachedAvailability>(eventId);
  if (cached) return cached;

  const event = await eventSeatRepository.findEvent(eventId);
  if (!event || event.status !== 'published') return null;
  const seats = await eventSeatRepository.findSeats(eventId);
  const holds = await holdStore.getMany(eventId, seats.map((s) => s.id));
  const prices = Object.fromEntries(Object.entries(event.prices).map(([c, p]) => [c, Number(p)]));

  const availability: CachedAvailability = {
    eventId: event.id,
    title: event.title,
    startsAt: event.starts_at.toISOString(),
    stageLabel: event.stage_label,
    rows: event.rows_count,
    cols: event.cols_count,
    prices,
    seats: seats.map((s) => {
      const hold = s.status === 'available' ? holds.get(s.id) : undefined;
      return {
        id: s.id,
        row: s.row_index,
        col: s.col_index,
        rowLabel: s.row_label,
        number: s.seat_number,
        label: s.label,
        category: s.category,
        price: prices[s.category] ?? 0,
        status: s.status === 'booked' ? 'booked' : hold ? 'held' : 'available',
        ...(hold && { holderId: hold.userId, holdExpiresAt: hold.expiresAt }),
      };
    }),
  };
  await seatCache.set(eventId, availability);
  return availability;
}

/** Re-reads availability after the next request and tells every viewer. */
async function changed(update: Parameters<typeof seatEvents.emit>[0]) {
  await seatCache.invalidate(update.eventId);
  seatEvents.emit(update);
}

async function requireOpenEvent(eventId: string) {
  const event = await eventSeatRepository.findEvent(eventId);
  if (!event || event.status !== 'published') throw eventNotFound();
  if (!isOpen(event)) throw AppError.conflict('Seat selection has closed for this event');
  return event;
}

export const seatService = {
  holdMs: () => env.SEAT_HOLD_TTL_SECONDS * 1000,

  /** GET /api/events/:id/seats. `userId` (optional) marks the caller's own holds. */
  async availability(eventId: string, userId?: string): Promise<SeatAvailability> {
    const cached = await loadAvailability(eventId);
    if (!cached) throw eventNotFound();
    // A hold whose time has passed is free, even if the expiry job has not run yet (or the cache is older).
    const now = Date.now();
    const data = {
      ...cached,
      seats: cached.seats.map((s) =>
        s.status === 'held' && (s.holdExpiresAt ?? 0) <= now ? { ...s, status: 'available' as const, holderId: undefined, holdExpiresAt: undefined } : s),
    };

    const mine = userId ? data.seats.filter((s) => s.status === 'held' && s.holderId === userId) : [];
    return {
      ...data,
      seats: data.seats.map(({ holderId, ...s }) => ({ ...s, heldByMe: !!userId && holderId === userId })),
      myHold: mine.length ? { seatIds: mine.map((s) => s.id), expiresAt: mine[0]!.holdExpiresAt! } : null,
      holdSeconds: env.SEAT_HOLD_TTL_SECONDS,
      maxSeatsPerUser: env.MAX_SEATS_PER_USER,
      open: new Date(data.startsAt).getTime() > Date.now(),
    };
  },

  /**
   * Holds one seat for the user. Atomic in the store (Redis SET NX in a Lua script), so when many
   * users click the same seat at the same moment exactly one gets it.
   */
  async hold(eventId: string, seatId: string, userId: string) {
    await requireOpenEvent(eventId);
    const seat = await eventSeatRepository.findSeat(eventId, seatId);
    if (!seat) throw AppError.notFound('Seat not found');
    if (seat.status === 'booked') throw AppError.conflict(`Seat ${seat.label} is already booked`);

    const result = await holdStore.hold(eventId, seatId, userId, seatService.holdMs(), env.MAX_SEATS_PER_USER);
    if (!result.ok) {
      throw result.reason === 'taken'
        ? AppError.conflict(`Seat ${seat.label} was just taken by someone else`)
        : AppError.conflict(`You can hold at most ${env.MAX_SEATS_PER_USER} seats for one event`);
    }
    if (result.created) {
      const job = { eventId, seatId, userId, expiresAt: result.expiresAt };
      try {
        await holdExpiryQueue.schedule(job);
      } catch (err) {
        // never leave a hold without its expiry: undo it and report the error
        await holdStore.release(eventId, seatId, userId).catch(() => undefined);
        throw err;
      }
      await changed({ eventId, seatId, status: 'held', userId, holdExpiresAt: result.expiresAt });
    }
    return { seatId, label: seat.label, expiresAt: result.expiresAt, created: result.created };
  },

  /** The user gives a seat back before the time is up. */
  async release(eventId: string, seatId: string, userId: string): Promise<void> {
    const expiresAt = await holdStore.release(eventId, seatId, userId);
    if (expiresAt === null) throw AppError.notFound('You are not holding this seat');
    await holdExpiryQueue.cancel({ eventId, seatId, userId, expiresAt });
    await changed({ eventId, seatId, status: 'available' });
  },

  async myHolds(eventId: string, userId: string) {
    const holds = await holdStore.ofUser(eventId, userId);
    return { seatIds: holds.map((h) => h.seatId), expiresAt: holds[0]?.expiresAt ?? null };
  },

  /** Run by the BullMQ worker (or a timer without Redis) when a hold's time is up. Safe to run twice. */
  async onHoldExpired(job: HoldExpiryJob): Promise<void> {
    if (!(await holdStore.expire(job.eventId, job.seatId, job.userId, job.expiresAt))) return;
    // the hold may have run out while the seat was being booked: then it is booked, not free
    const seat = await eventSeatRepository.findSeat(job.eventId, job.seatId);
    if (seat?.status === 'booked') return;
    await changed({ eventId: job.eventId, seatId: job.seatId, status: 'expired' });
  },

  /**
   * Called after a booking committed: the user's holds on those seats are used up (keys and expiry jobs
   * removed), the cache is dropped and everyone sees the seats as booked ("confirmed").
   */
  async seatsBooked(eventId: string, userId: string, seatIds: string[]): Promise<void> {
    for (const seatId of seatIds) {
      const expiresAt = await holdStore.release(eventId, seatId, userId);
      if (expiresAt !== null) await holdExpiryQueue.cancel({ eventId, seatId, userId, expiresAt });
    }
    await seatCache.invalidate(eventId);
    for (const seatId of seatIds) seatEvents.emit({ eventId, seatId, status: 'confirmed' });
  },

  /** Called after a booking was cancelled: the seats are free again ("cancelled"). */
  async seatsFreed(eventId: string, seatIds: string[]): Promise<void> {
    await seatCache.invalidate(eventId);
    for (const seatId of seatIds) seatEvents.emit({ eventId, seatId, status: 'cancelled' });
  },

  /** The event itself changed (prices, time, cancelled): drop the cache and tell viewers to reload. */
  async eventChanged(eventId: string, reason: 'updated' | 'cancelled'): Promise<void> {
    await seatCache.invalidate(eventId);
    seatEvents.emitEventChanged(eventId, reason);
  },
};

// without Redis, expiry timers run in this process
holdExpiryQueue.setMemoryHandler((job) => seatService.onHoldExpired(job));

export default seatService;
