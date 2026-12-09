import { z } from 'zod';

const optionalId = z.coerce.number().int().positive().optional().catch(undefined);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date').optional().catch(undefined);

/** Check-in / Check-out Log: search, Work Info filters, a date range and paging. */
export const activityQuerySchema = z.object({
  name_or_badge: z.string().trim().max(100).optional(),
  employee_id: optionalId,
  company_id: optionalId,
  department_id: optionalId,
  job_position_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  /** Manager / HR tabs: `own` = only my sessions, `team` = the people my scope reaches except me. Left out = everything my scope reaches. */
  view: z.enum(['own', 'team']).optional().catch(undefined),
  /** The attendance day, from and to (inclusive). */
  date_from: isoDate,
  date_to: isoDate,
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20).catch(20),
});
export type ActivityQuery = z.infer<typeof activityQuerySchema>;
