import { z } from 'zod';

/** POST /api/bookings: book the seats the user holds. */
export const createBookingSchema = z.object({
  eventId: z.uuid('Invalid event id'),
  seatIds: z
    .array(z.uuid('Invalid seat id'))
    .min(1, 'Choose at least one seat')
    .max(50, 'Too many seats')
    .refine((ids) => new Set(ids).size === ids.length, 'A seat is listed twice'),
});

export const bookingIdParamSchema = z.object({ id: z.uuid('Invalid booking id') });

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
