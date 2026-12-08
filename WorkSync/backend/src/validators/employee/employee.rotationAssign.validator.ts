import { z } from 'zod';
import { WEEKDAYS } from '../../utils/rotation.js';

const id = z.coerce.number().int().positive();
const isoDate = z.string({ error: 'Enter a valid date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalId = id.optional().catch(undefined);
/** Repeated query values (a=1&a=2) or a comma list → number[]. */
const idList = z.preprocess((value) => (value === undefined || value === '' ? undefined : String(value).split(',').map(Number)), z.array(id).max(200).optional()).catch(undefined);

const rule = {
  rotation_id: z.coerce.number({ error: 'Rotating shift is required' }).int().positive('Rotating shift is required'),
  start_date: isoDate,
  based_on: z.enum(['after', 'weekend', 'monthly'], { error: 'Choose when to rotate' }),
  rotate_after_days: z.coerce.number({ error: 'Enter the number of days' }).int('Enter whole days').min(1, 'Enter at least 1 day').max(365, 'At most 365 days').nullish().catch(null),
  rotate_every: z.string().trim().max(10).nullish(),
};

/** Fills in the one "rotate" value that matches Based On, and rejects a missing or invalid one. */
function checkRule(value: { based_on: string; rotate_after_days?: number | null; rotate_every?: string | null }, ctx: z.RefinementCtx) {
  if (value.based_on === 'after' && !value.rotate_after_days) ctx.addIssue({ code: 'custom', path: ['rotate_after_days'], message: 'Enter the number of days' });
  if (value.based_on === 'weekend' && !(WEEKDAYS as readonly string[]).includes(value.rotate_every ?? '')) ctx.addIssue({ code: 'custom', path: ['rotate_every'], message: 'Choose a weekday' });
  if (value.based_on === 'monthly' && !/^([1-9]|[12][0-9]|3[01]|last)$/.test(value.rotate_every ?? '')) ctx.addIssue({ code: 'custom', path: ['rotate_every'], message: 'Choose a day of the month' });
}
const tidy = <T extends { based_on: string; rotate_after_days?: number | null; rotate_every?: string | null }>(row: T) => ({
  ...row,
  rotate_after_days: row.based_on === 'after' ? (row.rotate_after_days ?? null) : null,
  rotate_every: row.based_on === 'after' ? null : (row.rotate_every ?? null),
});

/** Assign: one or more employees get the same rotation. */
export const rotationAssignCreateSchema = z.object({
  employee_ids: z.array(id, { error: 'Select at least one employee' }).min(1, 'Select at least one employee').max(500, 'Select at most 500 employees')
    .transform((ids) => [...new Set(ids)]),
  ...rule,
}).superRefine(checkRule).transform(tidy);
export type RotationAssignCreateInput = z.infer<typeof rotationAssignCreateSchema>;

/** Edit: one assignment (its employee stays the same). */
export const rotationAssignUpdateSchema = z.object({ ...rule }).superRefine(checkRule).transform(tidy);
export type RotationAssignUpdateInput = z.infer<typeof rotationAssignUpdateSchema>;

export const rotationAssignQuerySchema = z.object({
  /** Active / Inactive (archived) filter; none = both. */
  status: z.enum(['active', 'inactive']).optional().catch(undefined),
  /** mine = the viewer's own assignments (read only); team = everyone else's. */
  view: z.enum(['mine', 'team']).optional().catch(undefined),
  search: z.string().trim().max(100).optional(),
  name_or_badge: z.string().trim().max(100).optional(),
  employee_id: idList,
  rotation_id: idList,
  current_item_id: idList,
  next_item_id: idList,
  based_on: z.enum(['after', 'weekend', 'monthly']).optional().catch(undefined),
  next_switch_from: isoDate.optional().catch(undefined),
  next_switch_to: isoDate.optional().catch(undefined),
  company_id: optionalId,
  department_id: optionalId,
  job_position_id: optionalId,
  job_role_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  sort: z.enum(['employee', 'rotation', 'start_date', 'created']).default('created').catch('created'),
  order: z.enum(['asc', 'desc']).default('desc').catch('desc'),
});
export type RotationAssignQuery = z.infer<typeof rotationAssignQuerySchema>;

export const bulkIdsSchema = z.object({ ids: z.array(id).min(1).max(500) });
export const bulkActiveSchema = z.object({ ids: z.array(id).min(1).max(500), active: z.boolean() });
