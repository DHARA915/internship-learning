import { z } from 'zod';
import type { SeatCategory } from '@/features/admin/seat-maps/types';

export const MIN_DURATION = 15;
export const MAX_DURATION = 720;
export const MAX_PRICE = 100000;

const isHttpUrl = (v: string) => {
  try {
    const { protocol } = new URL(v);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

/** Form values are strings (what the inputs hold). */
export interface EventFormValues {
  title: string;
  venueId: string;
  seatMapId: string;
  date: string; // yyyy-mm-dd (local)
  time: string; // HH:mm (local)
  durationMinutes: string;
  description: string;
  imageUrl: string;
  prices: Partial<Record<SeatCategory, string>>;
}

const priceText = z
  .string()
  .trim()
  .min(1, 'Enter a price')
  .regex(/^\d+(\.\d{1,2})?$/, 'Use a number with at most 2 decimals')
  .transform(Number)
  .pipe(z.number().max(MAX_PRICE, `At most ${MAX_PRICE}`));

/**
 * Mirrors backend/src/validators/event.validator.ts. `categories` = the seat categories used in the
 * chosen hall (each needs a price). `checkFuture` is off when an existing event keeps its time.
 */
export const eventFormSchema = (categories: SeatCategory[], checkFuture: boolean) =>
  z
    .object({
      title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160, 'Title must be at most 160 characters'),
      venueId: z.string().min(1, 'Choose a venue'),
      seatMapId: z.string().min(1, 'Choose a hall'),
      date: z.string().min(1, 'Choose a date'),
      time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a start time'),
      durationMinutes: z
        .string()
        .regex(/^\d+$/, 'Whole minutes')
        .transform(Number)
        .pipe(z.number().min(MIN_DURATION, `At least ${MIN_DURATION} minutes`).max(MAX_DURATION, `At most ${MAX_DURATION} minutes`)),
      description: z.string().trim().max(2000, 'Must be at most 2000 characters'),
      imageUrl: z.string().trim().max(500).refine((v) => v === '' || isHttpUrl(v), 'Enter a valid http(s) URL'),
      prices: z.object(Object.fromEntries(categories.map((c) => [c, priceText]))),
    })
    .superRefine((v, ctx) => {
      const start = new Date(`${v.date}T${v.time}`);
      if (Number.isNaN(start.getTime())) {
        ctx.addIssue({ code: 'custom', path: ['date'], message: 'Enter a valid date' });
        return;
      }
      if (!checkFuture) return;
      // a past day is reported on the date, a past time of today on the time
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      if (new Date(`${v.date}T00:00`).getTime() < startOfToday.getTime()) {
        ctx.addIssue({ code: 'custom', path: ['date'], message: 'Date cannot be in the past' });
      } else if (start.getTime() <= Date.now()) {
        ctx.addIssue({ code: 'custom', path: ['time'], message: 'Start time must be in the future' });
      }
    })
    .transform((v) => ({
      seatMapId: v.seatMapId,
      title: v.title,
      description: v.description,
      imageUrl: v.imageUrl,
      // local date + time -> ISO with timezone, as the API expects
      startsAt: new Date(`${v.date}T${v.time}`).toISOString(),
      durationMinutes: v.durationMinutes,
      prices: v.prices as Partial<Record<SeatCategory, number>>,
    }));
