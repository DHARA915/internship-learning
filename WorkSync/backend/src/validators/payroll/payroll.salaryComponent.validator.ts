import { z } from 'zod';
import { SALARY_COMPONENT_CALC_TYPES, SALARY_COMPONENT_KINDS } from '../../types/payroll/payroll.salaryComponent.types.js';

/** Lists: which tab (kind), search by name, and active or archived. */
export const salaryComponentQuerySchema = z.object({
  kind: z.enum(SALARY_COMPONENT_KINDS).optional().catch(undefined),
  search: z.string().trim().max(100).optional(),
  active: z.enum(['true', 'false']).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).optional().catch('asc'),
});
export type SalaryComponentQuery = z.infer<typeof salaryComponentQuerySchema>;

export const salaryComponentSchema = z.object({
  name: z.string({ error: 'Enter the name' }).trim().min(1, 'Enter the name').max(100, 'Use at most 100 characters'),
  kind: z.enum(SALARY_COMPONENT_KINDS, { error: 'Choose Allowance or Deduction' }),
  calc_type: z.enum(SALARY_COMPONENT_CALC_TYPES, {
    error: (issue) => (issue.input === 'percent_of_ctc'
      ? "A percent of CTC can't be used: the CTC is worked out from the pay, so the rule would be circular. Use a percent of basic or a fixed amount."
      : 'Choose how it is calculated'),
  }),
  value: z.coerce.number({ error: 'Enter the value as a number' }).min(0, 'The value cannot be negative').max(9_999_999_999, 'The value is too large')
    .refine((amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6, 'Use at most 2 decimals'),
  description: z.string().trim().max(255, 'Use at most 255 characters').nullish().transform((text) => text || null),
  /** Left out, a new one is active and an edit keeps the current status. */
  is_active: z.boolean().optional(),
}).superRefine((input, context) => {
  if (input.calc_type !== 'fixed' && (input.value <= 0 || input.value > 100)) {
    context.addIssue({ code: 'custom', path: ['value'], message: 'A percent must be above 0 and at most 100' });
  }
});
export type SalaryComponentInput = z.infer<typeof salaryComponentSchema>;
