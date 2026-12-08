import { z } from 'zod';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const isoDate = z.string({ error: 'Enter a valid date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
/** The longest range the grid / an edit covers. */
export const MAX_ROSTER_DAYS = 31;

/** Shift Roster grid: a date range (default: this week), search, Work Info filters and paging. */
export const shiftRosterQuerySchema = z.object({
  date_from: isoDate.optional().catch(undefined),
  date_to: isoDate.optional().catch(undefined),
  name_or_badge: z.string().trim().max(100).optional(),
  employee_id: optionalId,
  company_id: optionalId,
  department_id: optionalId,
  job_position_id: optionalId,
  job_role_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  /** Export: only these employees (comma-separated ids). */
  ids: z.string().regex(/^\d+(,\d+)*$/).optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(25).catch(25),
});
export type ShiftRosterQuery = z.infer<typeof shiftRosterQuerySchema>;

/** Edit the roster: one employee, a day or a range, a shift (null = day off) or clear the override. */
export const shiftRosterEntrySchema = z.object({
  employee_id: z.coerce.number({ error: 'Employee is required' }).int().positive('Employee is required'),
  date_from: isoDate,
  date_to: isoDate.nullish(),
  shift_id: z.coerce.number().int().positive().nullable().default(null),
  /** true = remove the override (back to the normal shift). */
  clear: z.boolean().default(false),
});
export type ShiftRosterEntryInput = z.infer<typeof shiftRosterEntrySchema>;
