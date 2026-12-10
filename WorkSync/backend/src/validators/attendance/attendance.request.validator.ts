import { z } from 'zod';
import { MIN_OVERTIME_MINUTES } from '../../utils/attendanceEngine.js';

const optionalId = z.coerce.number().int().positive().optional().catch(undefined);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalDate = isoDate.optional().catch(undefined);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24 hours)');
const description = z.string({ error: 'Request description is required' }).trim().min(1, 'Request description is required').max(1000);

export const REQUEST_STATUSES = ['requested', 'approved', 'rejected'] as const;
export const REQUEST_KINDS = ['attendance', 'overtime', 'confirmation'] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

/** Attendance Requests list: "My Requests" (own) and "Requests to decide" (team). */
export const requestQuerySchema = z.object({
  view: z.enum(['own', 'team']).default('own').catch('own'),
  /** One kind, or several separated by commas ("attendance,confirmation": the Attendance Requests tab). */
  kind: z.string().optional().transform((value) => {
    const kinds = (value ?? '').split(',').filter((kind): kind is RequestKind => (REQUEST_KINDS as readonly string[]).includes(kind));
    return kinds.length ? [...new Set(kinds)] : undefined;
  }).catch(undefined),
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

/**
 * Three kinds, each with its own shape: a time correction (the day's first check-in and last check-out), a confirmation (the day is Pending and
 * the employee says why it is right) and overtime hours.
 */
export const requestBodySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('attendance'),
    attendance_date: isoDate,
    /** Older requests pointed at one session; new ones change the day's first check-in and last check-out. */
    activity_id: z.number().int().positive().nullable().optional(),
    check_in_date: isoDate, check_in_time: time, check_out_date: isoDate, check_out_time: time,
    description,
  }),
  z.object({ kind: z.literal('confirmation'), attendance_date: isoDate, description }),
  z.object({
    kind: z.literal('overtime'),
    attendance_date: isoDate,
    /** Extra minutes of that day to count as overtime. */
    overtime_minutes: z.number({ error: 'Overtime hours are required' }).int().min(MIN_OVERTIME_MINUTES, `Overtime must be at least ${MIN_OVERTIME_MINUTES} minutes`).max(16 * 60, 'At most 16 hours'),
    description,
  }),
]);
export type RequestBody = z.infer<typeof requestBodySchema>;

export const shiftOnQuerySchema = z.object({ date: isoDate });

export const decideSchema = z.object({ reason: z.string().trim().max(500).optional() });
export const rejectSchema = z.object({ reason: z.string({ error: 'Enter the reason for rejecting' }).trim().min(1, 'Enter the reason for rejecting').max(500) });
export const bulkDecideSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Select at least one request').max(200),
  reason: z.string().trim().max(500).optional(),
});
