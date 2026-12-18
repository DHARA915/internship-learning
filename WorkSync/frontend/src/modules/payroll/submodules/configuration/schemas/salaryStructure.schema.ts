import { z } from 'zod';

/**
 * A structure: its name, pay type, the basic's share of the monthly CTC (monthly only), the components it is made of (their ids as text) and an optional description.
 * `sample_annual_ctc` is only for the live preview under the form and is never saved.
 */
export const salaryStructureSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  pay_type: z.enum(['monthly', 'hourly']),
  basic_percent: z.string().trim(),
  sample_annual_ctc: z.string().trim(),
  component_ids: z.array(z.string()).max(50, 'A structure can have at most 50 components'),
  is_active: z.boolean(),
  description: z.string().trim().max(255, 'Use at most 255 characters'),
}).superRefine((input, context) => {
  if (input.pay_type !== 'monthly') return;
  const percent = Number(input.basic_percent);
  const fail = (message: string) => context.addIssue({ code: 'custom', path: ['basic_percent'], message });
  if (!input.basic_percent) return fail('Enter the basic as a percent of the monthly CTC');
  if (Number.isNaN(percent)) return fail('Enter the basic as a number');
  if (percent <= 0 || percent > 100) return fail('The basic must be above 0% and at most 100%');
  if (Math.abs(percent * 100 - Math.round(percent * 100)) > 1e-6) fail('Use at most 2 decimals');
});

export type SalaryStructureValues = z.infer<typeof salaryStructureSchema>;
