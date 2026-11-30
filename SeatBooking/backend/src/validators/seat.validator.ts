import { z } from 'zod';

export const eventSeatParamsSchema = z.object({
  id: z.uuid('Invalid event id'),
  seatId: z.uuid('Invalid seat id'),
});

export const holdSeatSchema = z.object({ seatId: z.uuid('Invalid seat id') });
