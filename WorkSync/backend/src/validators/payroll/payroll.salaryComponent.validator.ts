import { z } from 'zod';
import { SALARY_COMPONENT_CALC_TYPES, SALARY_COMPONENT_KINDS } from '../../types/payroll/payroll.salaryComponent.types.js';

const RESERVED_NAME = 'Special Allowance';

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
  kind: z.enum(SALARY_COMPONENT_KINDS, { error: 'Choose Allowance, Deduction or Employer Contribution' }),
  calc_type: z.enum(SALARY_COMPONENT_CALC_TYPES, { error: 'Choose how it is calculated' }),
  value: z.coerce.number({ error: 'Enter the value as a number' }).min(0, 'The value cannot be negative').max(9_999_999_999, 'The value is too large')
    .refine((amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6, 'Use at most 2 decimals'),
  description: z.string().trim().max(255, 'Use at most 255 characters').nullish().transform((text) => text || null),
}).superRefine((input, context) => {
  if (input.calc_type !== 'fixed' && (input.value <= 0 || input.value > 100)) {
    context.addIssue({ code: 'custom', path: ['value'], message: 'A percent must be above 0 and at most 100' });
  }
  // The balancing line of every payslip is called Special Allowance, so a component cannot take the name.
  if (input.name.toLowerCase() === RESERVED_NAME.toLowerCase()) {
    context.addIssue({ code: 'custom', path: ['name'], message: `"${RESERVED_NAME}" is the balancing line every payslip adds by itself. Use another name, for example "Fixed ${RESERVED_NAME}".` });
  }
  if (input.kind === 'employer_contribution' && input.calc_type === 'percent_of_ctc' && input.value > 100) {
    context.addIssue({ code: 'custom', path: ['value'], message: 'A percent must be above 0 and at most 100' });
  }
});
export type SalaryComponentInput = z.infer<typeof salaryComponentSchema>;
