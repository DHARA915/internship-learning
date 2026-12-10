import { z } from 'zod';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const isRealDate = (value: string) => new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isoDate = z.string({ error: 'Assigned date is required' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date').refine((value) => !Number.isNaN(Date.parse(value)) && isRealDate(value), 'Enter a valid date');
const days = (label: string) => z.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`).max(366, `${label} cannot be more than 366`)
  .refine((value) => Number.isInteger(value * 2), 'Use whole or half days (for example 1 or 1.5)');

/** Leave Balance (`view`: my own, or my team's) and Assigned Leave (every balance the scope reaches) lists. */
export const balanceQuerySchema = z.object({
  view: z.enum(['own', 'team']).default('team').catch('team'),
  name_or_badge: z.string().trim().max(100).optional(),
  employee_id: optionalId,
  leave_type_id: optionalId,
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20).catch(20),
});
export type BalanceQuery = z.infer<typeof balanceQuerySchema>;

/** Assign leave: the same days to one or many employees. */
export const assignSchema = z.object({
  employee_ids: z.array(id, { error: 'Choose at least one employee' }).min(1, 'Choose at least one employee').max(500, 'Choose at most 500 employees').transform((chosen) => [...new Set(chosen)]),
  leave_type_id: id.refine(() => true, 'Choose a leave type'),
  days: days('Days').refine((value) => value > 0, 'Enter at least half a day'),
  carryforward_days: days('Carry forward days').default(0),
  assigned_date: isoDate,
});
export type AssignInput = z.infer<typeof assignSchema>;

/** Change one balance: the days of the cycle and the carried forward ones, with a short reason for the history. */
export const adjustSchema = z.object({
  assigned_days: days('Days'),
  carryforward_days: days('Carry forward days'),
  assigned_date: isoDate,
  note: z.string().trim().max(200, 'Use at most 200 characters').nullish().transform((text) => text || null),
});
export type AdjustInput = z.infer<typeof adjustSchema>;
