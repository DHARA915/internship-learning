import { z } from 'zod';

export const OVERTIME_MULTIPLIER_MIN = 1;
export const OVERTIME_MULTIPLIER_MAX = 5;

/** The form keeps the multiplier as typed text; it becomes a number on save. Same limits as the server. */
export const payrollSettingSchema = z.object({
  overtime_multiplier: z.string().trim().min(1, 'Enter the overtime multiplier, e.g. 1.5'),
}).superRefine((input, context) => {
  if (!input.overtime_multiplier) return;
  const value = Number(input.overtime_multiplier);
  const fail = (message: string) => context.addIssue({ code: 'custom', path: ['overtime_multiplier'], message });
  if (Number.isNaN(value)) return fail('Enter the multiplier as a number, e.g. 1.5');
  if (value < OVERTIME_MULTIPLIER_MIN) return fail(`The multiplier cannot be below ${OVERTIME_MULTIPLIER_MIN}: overtime is never paid less than the normal hourly rate`);
  if (value > OVERTIME_MULTIPLIER_MAX) return fail(`The multiplier cannot be above ${OVERTIME_MULTIPLIER_MAX}`);
  if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) fail('Use at most 2 decimals');
});
export type PayrollSettingValues = z.infer<typeof payrollSettingSchema>;
