import { z } from 'zod';

const optionalId = z.coerce.number().int().positive().optional().catch(undefined);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalDate = isoDate.optional().catch(undefined);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24 hours)');
const description = z.string({ error: 'Request description is required' }).trim().min(1, 'Request description is required').max(1000);

export const REQUEST_STATUSES = ['requested', 'approved', 'rejected'] as const;

/** Attendance Requests list: "My Requests" (own) and "Requests to decide" (team). */
export const requestQuerySchema = z.object({
  view: z.enum(['own', 'team']).default('own').catch('own'),
  kind: z.enum(['attendance', 'overtime']).optional().catch(undefined),
  status: z.enum(REQUEST_STATUSES).optional().catch(undefined),
  name_or_badge: z.string().trim().max(100).optional(),
  employee_id: optionalId,
  company_id: optionalId,
  department_id: optionalId,
  job_position_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  date_from: optionalDate,
  date_to: optionalDate,
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20).catch(20),
});
export type RequestQuery = z.infer<typeof requestQuerySchema>;

/** A correction (fix one session or add a missed one) or an overtime request; the shape is checked per kind. */
export const requestBodySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('attendance'),
    attendance_date: isoDate,
    /** The session to correct; empty = add a missed session. */
    activity_id: z.number().int().positive().nullable().optional(),
    check_in_date: isoDate, check_in_time: time, check_out_date: isoDate, check_out_time: time,
    description,
  }),
  z.object({
    kind: z.literal('overtime'),
    attendance_date: isoDate,
    /** Extra minutes of that day to count as overtime. */
    overtime_minutes: z.number({ error: 'Overtime hours are required' }).int().min(1, 'Enter the overtime hours').max(16 * 60, 'At most 16 hours'),
    description,
  }),
]);
export type RequestBody = z.infer<typeof requestBodySchema>;

export const decideSchema = z.object({ reason: z.string().trim().max(500).optional() });
export const rejectSchema = z.object({ reason: z.string({ error: 'Enter the reason for rejecting' }).trim().min(1, 'Enter the reason for rejecting').max(500) });
export const bulkDecideSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Select at least one request').max(200),
  reason: z.string().trim().max(500).optional(),
});
