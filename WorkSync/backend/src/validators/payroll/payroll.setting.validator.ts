import { z } from 'zod';

export const OVERTIME_MULTIPLIER_MIN = 1;
export const OVERTIME_MULTIPLIER_MAX = 5;

export const payrollSettingSchema = z.object({
  overtime_multiplier: z.coerce.number({ error: 'Enter the multiplier as a number, e.g. 1.5' })
    .min(OVERTIME_MULTIPLIER_MIN, `The multiplier cannot be below ${OVERTIME_MULTIPLIER_MIN}: overtime is never paid less than the normal hourly rate`)
    .max(OVERTIME_MULTIPLIER_MAX, `The multiplier cannot be above ${OVERTIME_MULTIPLIER_MAX}`)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Use at most 2 decimals'),
});
export type PayrollSettingInput = z.infer<typeof payrollSettingSchema>;
