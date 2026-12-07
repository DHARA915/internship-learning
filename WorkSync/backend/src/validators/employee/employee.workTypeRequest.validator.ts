import { z } from 'zod';
import { STATUSES } from './employee.shiftRequest.validator.js';

export { bulkIdsSchema, commentSchema } from './employee.shiftRequest.validator.js';

const id = z.coerce.number().int().positive();
const isoDate = z.string({ error: 'Enter a valid date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalId = id.optional().catch(undefined);

/** Create / Edit Work Type Request. Dates, current work type and overlap are checked in the service. */
export const workTypeRequestSchema = z.object({
  employee_id: z.coerce.number({ error: 'Employee is required' }).int().positive('Employee is required'),
  work_type_id: z.coerce.number({ error: 'Requesting work type is required' }).int().positive('Requesting work type is required'),
  requested_date: isoDate,
  requested_till: isoDate.nullish(),
  is_permanent: z.boolean().default(false),
  description: z.string({ error: 'Description is required' }).trim().min(1, 'Description is required').max(255, 'Use at most 255 characters'),
});
export type WorkTypeRequestInput = z.infer<typeof workTypeRequestSchema>;

/** List: view, search, filters (Horilla's Work Info + Work Type Request groups) and sort. */
export const workTypeRequestQuerySchema = z.object({
  /** mine = the viewer's own requests; team = everyone else's they can see (to decide). */
  view: z.enum(['mine', 'team']).optional(),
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
  requested_work_type_id: optionalId,
  previous_work_type_id: optionalId,
  requested_date: isoDate.optional().catch(undefined),
  date_from: isoDate.optional().catch(undefined),
  date_to: isoDate.optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
  sort: z.enum(['employee', 'requested_date', 'requested_till', 'created']).default('created'),
  order: z.enum(['asc', 'desc']).default('desc'),
  /** Export: only these rows. */
  ids: z.string().regex(/^\d+(,\d+)*$/).optional().catch(undefined),
});
export type WorkTypeRequestQuery = z.infer<typeof workTypeRequestQuerySchema>;
