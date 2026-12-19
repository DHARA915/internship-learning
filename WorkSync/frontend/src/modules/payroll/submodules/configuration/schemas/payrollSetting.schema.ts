import { z } from 'zod';

export const OVERTIME_MULTIPLIER_MIN = 1;
export const OVERTIME_MULTIPLIER_MAX = 5;

/** A rate in percent as typed text: 0 to 100 with at most 2 decimals. */
const checkPercent = (value: string, what: string, path: 'employer_pf_percent' | 'gratuity_percent', context: z.RefinementCtx) => {
  const fail = (message: string) => context.addIssue({ code: 'custom', path: [path], message });
  const number = Number(value);
  if (Number.isNaN(number)) return fail(`Enter the ${what} as a number, e.g. 12`);
  if (number < 0) return fail(`The ${what} cannot be below 0`);
  if (number > 100) return fail(`The ${what} cannot be above 100`);
  if (Math.abs(number * 100 - Math.round(number * 100)) > 1e-6) fail('Use at most 2 decimals');
};

/** The form keeps the numbers as typed text; they become numbers on save. Same limits as the server. */
export const payrollSettingSchema = z.object({
  overtime_multiplier: z.string().trim().min(1, 'Enter the overtime multiplier, e.g. 1.5'),
  employer_pf_percent: z.string().trim().min(1, 'Enter the employer PF percent, e.g. 12'),
  gratuity_percent: z.string().trim().min(1, 'Enter the gratuity percent, e.g. 4.81'),
}).superRefine((input, context) => {
  if (input.employer_pf_percent) checkPercent(input.employer_pf_percent, 'employer PF percent', 'employer_pf_percent', context);
  if (input.gratuity_percent) checkPercent(input.gratuity_percent, 'gratuity percent', 'gratuity_percent', context);
  if (!input.overtime_multiplier) return;
  const value = Number(input.overtime_multiplier);
  const fail = (message: string) => context.addIssue({ code: 'custom', path: ['overtime_multiplier'], message });
  if (Number.isNaN(value)) return fail('Enter the multiplier as a number, e.g. 1.5');
  if (value < OVERTIME_MULTIPLIER_MIN) return fail(`The multiplier cannot be below ${OVERTIME_MULTIPLIER_MIN}: overtime is never paid less than the normal hourly rate`);
  if (value > OVERTIME_MULTIPLIER_MAX) return fail(`The multiplier cannot be above ${OVERTIME_MULTIPLIER_MAX}`);
  if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) fail('Use at most 2 decimals');
});
export type PayrollSettingValues = z.infer<typeof payrollSettingSchema>;
