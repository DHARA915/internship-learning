import { z } from 'zod';
import { MAX_COLS, MAX_ROWS } from './layout';

/** Form values are strings (what the inputs hold); rows/cols are parsed to numbers here. */
const size = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} are required`)
    .regex(/^\d+$/, `${label} must be a whole number`)
    .transform(Number)
    .pipe(z.number().min(1, `At least 1`).max(max, `At most ${max}`));

// mirrors backend/src/validators/seatMap.validator.ts (the seats themselves are checked by the editor)
export const seatMapDetailsSchema = z.object({
  venueId: z.string().min(1, 'Choose a venue'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name must be at most 120 characters'),
  stageLabel: z.string().trim().max(40, 'Must be at most 40 characters'),
  rows: size('Rows', MAX_ROWS),
  cols: size('Columns', MAX_COLS),
});

export type SeatMapDetailsValues = z.input<typeof seatMapDetailsSchema>;
