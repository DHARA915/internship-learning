import { z } from 'zod';
import { SEAT_CATEGORIES, SEAT_MAP_LIMITS } from '../models/seatMap.model.js';

const { maxRows, maxCols } = SEAT_MAP_LIMITS;

const seatSchema = z.object({
  row: z.number().int('Row must be a whole number').min(0),
  col: z.number().int('Column must be a whole number').min(0),
  category: z.enum(SEAT_CATEGORIES, `Category must be one of: ${SEAT_CATEGORIES.join(', ')}`).default('regular'),
});

/**
 * The whole layout is sent at once (create and update):
 * { venueId, name, stageLabel?, rows, cols, seats: [{ row, col, category }] }
 * Seat labels are NOT sent: the server computes them (utils/seatLabels.ts).
 */
export const seatMapSchema = z
  .object({
    venueId: z.uuid('Choose a venue'),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name must be at most 120 characters'),
    stageLabel: z
      .string()
      .trim()
      .max(40, 'Must be at most 40 characters')
      .transform((v) => v || 'Screen')
      .default('Screen'),
    rows: z.number().int().min(1, 'At least 1 row').max(maxRows, `At most ${maxRows} rows`),
    cols: z.number().int().min(1, 'At least 1 column').max(maxCols, `At most ${maxCols} columns`),
    seats: z.array(seatSchema).min(1, 'Add at least one seat').max(maxRows * maxCols),
  })
  .superRefine((v, ctx) => {
    const taken = new Set<string>();
    for (const [i, s] of v.seats.entries()) {
      if (s.row >= v.rows || s.col >= v.cols) {
        ctx.addIssue({ code: 'custom', path: ['seats', i], message: `Seat (${s.row}, ${s.col}) is outside the ${v.rows}×${v.cols} grid` });
        continue;
      }
      const key = `${s.row}:${s.col}`;
      if (taken.has(key)) ctx.addIssue({ code: 'custom', path: ['seats', i], message: `Two seats on the same cell (${s.row}, ${s.col})` });
      taken.add(key);
    }
  });

export const seatMapIdParamSchema = z.object({ id: z.uuid('Invalid seat map id') });

export const seatMapListQuerySchema = z.object({ venueId: z.uuid('Invalid venue id').optional() });

export type SeatMapInput = z.infer<typeof seatMapSchema>;
