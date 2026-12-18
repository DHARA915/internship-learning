import { z } from 'zod';

/** The form keeps the value as typed text; it becomes a number on save. A percent must be above 0 and at most 100, a fixed amount 0 or more, both with at most 2 decimals. */
export const salaryComponentSchema = z.object({
  name: z.string().trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters')
    .refine((name) => name.toLowerCase() !== 'special allowance', 'Special Allowance is the balancing line every payslip adds by itself. Use another name, for example Fixed Special Allowance.'),
  kind: z.enum(['allowance', 'deduction', 'employer_contribution']),
  calc_type: z.enum(['fixed', 'percent_of_basic', 'percent_of_ctc']),
  value: z.string().trim().min(1, 'Enter the value'),
  description: z.string().trim().max(255, 'Use at most 255 characters'),
}).superRefine((input, context) => {
  if (!input.value) return;
  const amount = Number(input.value);
  const fail = (message: string) => context.addIssue({ code: 'custom', path: ['value'], message });
  if (Number.isNaN(amount)) return fail('Enter the value as a number');
  if (amount < 0) return fail('The value cannot be negative');
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) return fail('Use at most 2 decimals');
  if (input.calc_type !== 'fixed' && (amount <= 0 || amount > 100)) fail('A percent must be above 0 and at most 100');
});
export type SalaryComponentValues = z.infer<typeof salaryComponentSchema>;
