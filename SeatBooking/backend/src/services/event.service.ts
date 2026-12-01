import { toEvent, type Event, type EventStatus } from '../models/event.model.js';
import { SEAT_CATEGORIES, type SeatCategory } from '../models/seatMap.model.js';
import eventRepository, { type EventWrite, type LockedEvent } from '../repositories/event.repository.js';
import seatMapRepository from '../repositories/seatMap.repository.js';
import seatService from './seat.service.js';
import bookingService from './booking.service.js';
import AppError from '../utils/AppError.js';
import type { AdminEventListQuery, EventInput, PublicEventListQuery } from '../validators/event.validator.js';

const notFound = () => AppError.notFound('Event not found');
const invalid = (field: string, message: string) => new AppError(400, 'Validation failed', 'VALIDATION_ERROR', [{ field, message }]);

const LABEL: Record<SeatCategory, string> = { regular: 'Regular', premium: 'Premium', vip: 'VIP', accessible: 'Accessible' };

/**
 * Checks the input against the chosen hall and turns it into what the repository writes:
 *  - the hall must exist
 *  - every seat category used in the hall needs a price; prices for categories it does not use are dropped
 */
async function prepare(input: EventInput): Promise<EventWrite> {
  const hall = await seatMapRepository.findById(input.seatMapId);
  if (!hall) throw invalid('seatMapId', 'Hall not found');

  const used = SEAT_CATEGORIES.filter((c) => (hall.category_counts[c] ?? 0) > 0);
  const missing = used.filter((c) => input.prices[c] === undefined);
  if (missing.length) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR',
      missing.map((c) => ({ field: `prices.${c}`, message: `Set a price for ${LABEL[c]} seats` })));
  }

  return {
    seatMapId: input.seatMapId,
    title: input.title,
    description: input.description ?? null,
    imageUrl: input.imageUrl ?? null,
    startsAt: input.startsAt,
    endsAt: new Date(input.startsAt.getTime() + input.durationMinutes * 60_000),
    prices: Object.fromEntries(used.map((c) => [c, input.prices[c]!])),
  };
}

const mustBeFuture = (startsAt: Date) => {
  if (startsAt.getTime() <= Date.now()) throw invalid('startsAt', 'Start time must be in the future');
};

/**
 * Lifecycle:  draft ──publish──▶ published ──cancel──▶ cancelled
 *               └──────────────cancel───────────────────▲
 *  - edit:    draft and published (not cancelled, not ended). The hall can only change while draft.
 *  - publish: draft only, and only before it starts.
 *  - cancel:  draft or published, before it ends. Frees the hall's time slot.
 *  - delete:  draft or cancelled, and only without bookings. A published event must be cancelled first.
 */
export const eventService = {
  /* ---------- admin ---------- */

  async list(filter: AdminEventListQuery = {}): Promise<Event[]> {
    return (await eventRepository.findAll(filter)).map((r) => toEvent(r));
  },

  async get(id: string): Promise<Event> {
    const row = await eventRepository.findById(id);
    if (!row) throw notFound();
    return toEvent(row);
  },

  async create(input: EventInput): Promise<Event> {
    mustBeFuture(input.startsAt);
    return toEvent(await eventRepository.create(await prepare(input)));
  },

  async update(id: string, input: EventInput): Promise<Event> {
    const data = await prepare(input);
    const row = await eventRepository.update(id, data, (current: LockedEvent) => {
      if (current.status === 'cancelled') throw AppError.conflict('A cancelled event cannot be edited');
      if (current.ends_at.getTime() <= Date.now()) throw AppError.conflict('This event has already ended');
      if (current.seat_map_id !== data.seatMapId) {
        if (current.status !== 'draft') throw invalid('seatMapId', 'The hall can only be changed while the event is a draft');
        if (current.booked > 0) throw invalid('seatMapId', 'The hall cannot be changed after seats are booked');
      }
      // a new time must be in the future (an unchanged time of a running event is fine)
      if (current.starts_at.getTime() !== data.startsAt.getTime()) mustBeFuture(data.startsAt);
    });
    if (!row) throw notFound();
    await seatService.eventChanged(id, 'updated'); // prices / time may have changed
    return toEvent(row);
  },

  async publish(id: string): Promise<Event> {
    const row = await eventRepository.setStatus(id, 'published', (current) => {
      if (current.status === 'published') throw AppError.conflict('This event is already published');
      if (current.status === 'cancelled') throw AppError.conflict('A cancelled event cannot be published');
      if (current.starts_at.getTime() <= Date.now()) throw AppError.conflict('This event has already started');
    });
    if (!row) throw notFound();
    return toEvent(row);
  },

  async cancel(id: string): Promise<Event> {
    const row = await eventRepository.setStatus(id, 'cancelled', (current) => {
      if (current.status === 'cancelled') throw AppError.conflict('This event is already cancelled');
      if (current.ends_at.getTime() <= Date.now()) throw AppError.conflict('This event has already ended');
    });
    if (!row) throw notFound();
    await bookingService.cancelAllForEvent(id); // every booking of the event is cancelled, seats freed
    await seatService.eventChanged(id, 'cancelled'); // seat picker closes for everyone watching
    return toEvent(row);
  },

  async remove(id: string): Promise<void> {
    const removed = await eventRepository.remove(id, (current) => {
      if (current.status === 'published') throw AppError.conflict('Cancel the event before deleting it');
      if (current.booked > 0) throw AppError.conflict('This event has bookings and cannot be deleted');
    });
    if (!removed) throw notFound();
  },

  /* ---------- public ---------- */

  async listPublished(filter: PublicEventListQuery = {}): Promise<Event[]> {
    return (await eventRepository.findPublished(filter)).map((r) => toEvent(r));
  },

  /** Only published events are visible to the public; drafts and cancelled ones are 404. */
  async getPublished(id: string): Promise<Event> {
    const row = await eventRepository.findById(id);
    const visible: EventStatus[] = ['published'];
    if (!row || !visible.includes(row.status)) throw notFound();
    return toEvent(row);
  },
};

export default eventService;
