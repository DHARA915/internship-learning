import { z } from 'zod';

const id = z.coerce.number().int().positive();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalId = id.optional().catch(undefined);

/** Take An Action form (create, duplicate and edit). Unit / Days / Hours are checked against the action type in the service. */
export const disciplinarySchema = z.object({
  employee_ids: z.array(id, { error: 'Choose at least one employee' }).min(1, 'Choose at least one employee').max(200)
    .transform((ids) => [...new Set(ids)]),
  action_type_id: z.coerce.number({ error: 'Action is required' }).int().positive('Action is required'),
  description: z.string({ error: 'Description is required' }).trim().min(1, 'Description is required').max(255, 'Use at most 255 characters'),
  start_date: isoDate,
  unit_in: z.enum(['days', 'hours']).nullish(),
  days: z.coerce.number().int('Enter whole days').min(1, 'Enter at least 1 day').max(3650).nullish(),
  hours: z.string().trim().regex(/^\d{1,3}:[0-5]\d$/, 'Use HH:MM').refine((value) => !/^0+:00$/.test(value), 'Enter more than 00:00').nullish(),
  /** Duplicate: copy this action's attachment when no new file is uploaded. */
  copy_attachment_from: id.nullish(),
  /** Edit: take the current attachment off. */
  remove_attachment: z.boolean().optional(),
});
export type DisciplinaryInput = z.infer<typeof disciplinarySchema>;

/** List: search, filters (Horilla's Disciplinary Action + Work Information groups) and sort. */
export const disciplinaryQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  employee_id: optionalId,
  action_type_id: optionalId,
  /** Filter → Name or Badge ID: employees only (the toolbar search also matches the action and description). */
  name_or_badge: z.string().trim().max(100).optional(),
  date_from: isoDate.optional().catch(undefined),
  date_to: isoDate.optional().catch(undefined),
  company_id: optionalId,
  department_id: optionalId,
  job_position_id: optionalId,
  job_role_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  sort: z.enum(['action', 'start_date', 'created']).default('created'),
  order: z.enum(['asc', 'desc']).default('desc'),
});
export type DisciplinaryQuery = z.infer<typeof disciplinaryQuerySchema>;

export const bulkIdsSchema = z.object({ ids: z.array(id).min(1).max(500) });
