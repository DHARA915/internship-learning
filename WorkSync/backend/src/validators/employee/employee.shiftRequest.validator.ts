import { z } from 'zod';

const id = z.coerce.number().int().positive();
const isoDate = z.string({ error: 'Enter a valid date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalId = id.optional().catch(undefined);

/** Create Shift Request / Shift Swap Request / Edit. Dates, overlap and partner shift are checked in the service. */
export const shiftRequestSchema = z.object({
  employee_id: z.coerce.number({ error: 'Employee is required' }).int().positive('Employee is required'),
  shift_id: z.coerce.number({ error: 'Requesting shift is required' }).int().positive('Requesting shift is required'),
  requested_date: isoDate,
  requested_till: isoDate.nullish(),
  is_permanent: z.boolean().default(false),
  /** Swap: the colleague who takes over the employee's current shift. */
  reallocate_to: id.nullish(),
  description: z.string({ error: 'Description is required' }).trim().min(1, 'Description is required').max(255, 'Use at most 255 characters'),
});
export type ShiftRequestInput = z.infer<typeof shiftRequestSchema>;

export const STATUSES = ['requested', 'approved', 'canceled'] as const;

/** List: tab, search, filters (Horilla's Work Info + Shift Request groups) and sort. */
export const shiftRequestQuerySchema = z.object({
  tab: z.enum(['requests', 'allocations']).default('requests'),
  /** mine = the viewer's own requests; received = swaps asking the viewer; team = everyone else's (to decide). */
  view: z.enum(['mine', 'received', 'team']).optional(),
  search: z.string().trim().max(100).optional(),
  name_or_badge: z.string().trim().max(100).optional(),
  employee_id: optionalId,
  company_id: optionalId,
  department_id: optionalId,
  job_position_id: optionalId,
  job_role_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  gender: z.string().trim().max(20).optional(),
  is_active: z.enum(['true', 'false']).optional().catch(undefined),
  requested_shift_id: optionalId,
  previous_shift_id: optionalId,
  requested_date: isoDate.optional().catch(undefined),
  date_from: isoDate.optional().catch(undefined),
  date_to: isoDate.optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
  sort: z.enum(['employee', 'requested_date', 'requested_till', 'created']).default('created'),
  order: z.enum(['asc', 'desc']).default('desc'),
  /** Export: only these rows. */
  ids: z.string().regex(/^\d+(,\d+)*$/).optional().catch(undefined),
});
export type ShiftRequestQuery = z.infer<typeof shiftRequestQuerySchema>;

export const bulkIdsSchema = z.object({ ids: z.array(id).min(1).max(500) });
export const respondSchema = z.object({ available: z.boolean() });
export const commentSchema = z.object({
  comment: z.string({ error: 'Comment is required' }).trim().min(1, 'Comment is required').max(1000, 'Use at most 1000 characters'),
});
