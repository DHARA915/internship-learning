import { z } from 'zod';
import { EVENT_LIMITS, EVENT_STATUSES } from '../models/event.model.js';
import { SEAT_CATEGORIES } from '../models/seatMap.model.js';

const { minDuration, maxDuration, maxPrice } = EVENT_LIMITS;

const isHttpUrl = (v: string) => {
  try {
    const { protocol } = new URL(v);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

const price = z
  .number('Enter a price')
  .min(0, 'Price cannot be negative')
  .max(maxPrice, `Price must be at most ${maxPrice}`)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'At most 2 decimals');

/**
 * Create and update (PUT) send the whole event:
 * { seatMapId, title, description?, imageUrl?, startsAt (ISO with offset), durationMinutes, prices: { regular: 250, vip: 600 } }
 * Which categories need a price depends on the hall, so the service checks that part.
 */
export const eventSchema = z.object({
  seatMapId: z.uuid('Choose a hall'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160, 'Title must be at most 160 characters'),
  description: z.string().trim().max(2000, 'Must be at most 2000 characters').transform((v) => v || null).nullish(),
  imageUrl: z
    .string()
    .trim()
    .max(500, 'Must be at most 500 characters')
    .refine((v) => v === '' || isHttpUrl(v), 'Enter a valid http(s) URL')
    .transform((v) => v || null)
    .nullish(),
  startsAt: z.iso.datetime({ offset: true, message: 'Enter a valid date and time' }).transform((v) => new Date(v)),
  durationMinutes: z.number().int('Whole minutes').min(minDuration, `At least ${minDuration} minutes`).max(maxDuration, `At most ${maxDuration} minutes`),
  prices: z.partialRecord(z.enum(SEAT_CATEGORIES), price).default({}),
});

export const eventIdParamSchema = z.object({ id: z.uuid('Invalid event id') });

export const adminEventListQuerySchema = z.object({
  status: z.enum(EVENT_STATUSES).optional(),
  venueId: z.uuid('Invalid venue id').optional(),
});

export const publicEventListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
});

export type EventInput = z.infer<typeof eventSchema>;
export type AdminEventListQuery = z.infer<typeof adminEventListQuerySchema>;
export type PublicEventListQuery = z.infer<typeof publicEventListQuerySchema>;
