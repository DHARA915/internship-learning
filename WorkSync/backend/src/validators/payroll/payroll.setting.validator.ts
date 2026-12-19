import { z } from 'zod';

export const OVERTIME_MULTIPLIER_MIN = 1;
export const OVERTIME_MULTIPLIER_MAX = 5;

const twoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
/** A rate in percent, 0 to 100 with at most 2 decimals; left out of a request it stays as it is. */
const percent = (what: string) => z.coerce.number({ error: `Enter the ${what} as a number, e.g. 12` })
  .min(0, `The ${what} cannot be below 0`).max(100, `The ${what} cannot be above 100`).refine(twoDecimals, 'Use at most 2 decimals').optional();

export const payrollSettingSchema = z.object({
  overtime_multiplier: z.coerce.number({ error: 'Enter the multiplier as a number, e.g. 1.5' })
    .min(OVERTIME_MULTIPLIER_MIN, `The multiplier cannot be below ${OVERTIME_MULTIPLIER_MIN}: overtime is never paid less than the normal hourly rate`)
    .max(OVERTIME_MULTIPLIER_MAX, `The multiplier cannot be above ${OVERTIME_MULTIPLIER_MAX}`)
    .refine(twoDecimals, 'Use at most 2 decimals'),
  employer_pf_percent: percent('employer PF percent'),
  gratuity_percent: percent('gratuity percent'),
});
export type PayrollSettingInput = z.infer<typeof payrollSettingSchema>;
