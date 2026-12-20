import { z } from 'zod';
import { PAYSLIP_STATUSES } from '../../types/payroll/payroll.payslip.types.js';

export const monthText = z.string({ error: 'Choose the month' }).regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose the month');

export const payslipListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.string().optional().transform((value) => (value ? value.split(',').filter((entry) => (PAYSLIP_STATUSES as readonly string[]).includes(entry)) : [])),
  month: monthText.optional().catch(undefined),
  employee_id: z.coerce.number().int().positive().optional().catch(undefined),
  /** Only these payslips (the ones a Generate run just made). */
  ids: z.string().optional().transform((value) => (value ? value.split(',').map(Number).filter((id) => Number.isInteger(id) && id > 0).slice(0, 500) : [])),
  department_id: z.coerce.number().int().positive().optional().catch(undefined),
  /** `own` = my own payslips (confirmed and paid only), `team` = everyone else's I may see; left out, the permission's scope decides alone. */
  view: z.enum(['own', 'team']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
  sort: z.enum(['employee', 'period_start', 'gross', 'net', 'status']).catch('period_start').default('period_start'),
  order: z.enum(['asc', 'desc']).catch('desc').default('desc'),
});
export type PayslipListQuery = z.infer<typeof payslipListQuery>;

/** Who can be given a payslip for a month. */
export const eligibleQuery = z.object({ month: monthText });

/** Preview and generate: a month and at least one employee (at most 500 at a time). The month must be finished: the calculator says so otherwise. */
export const generateBody = z.object({
  month: monthText,
  employee_ids: z.array(z.coerce.number().int().positive(), { error: 'Choose at least one employee' }).min(1, 'Choose at least one employee').max(500, 'Choose at most 500 employees at a time'),
});
export type GenerateInput = z.infer<typeof generateBody>;

const ids = z.array(z.coerce.number().int().positive(), { error: 'Select at least one payslip' }).min(1, 'Select at least one payslip').max(200, 'Select at most 200 payslips at a time');
export const payslipIdsBody = z.object({ ids });
export const markPaidBody = z.object({
  ids,
  paid_on: z.string({ error: 'Enter the date the pay was given' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the date the pay was given').refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Enter a real date'),
});
