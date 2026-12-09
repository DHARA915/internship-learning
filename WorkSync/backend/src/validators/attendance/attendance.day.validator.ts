import { z } from 'zod';

const optionalId = z.coerce.number().int().positive().optional().catch(undefined);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const optionalDate = isoDate.optional().catch(undefined);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24 hours)');
const flag = z.enum(['true', 'false']).optional().catch(undefined);

/** Attendances / My Attendances list: one row per employee per day. */
export const attendanceQuerySchema = z.object({
  /** `own` = My Attendances; `team` = the people my scope reaches except me. */
  view: z.enum(['own', 'team']).default('team').catch('team'),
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
  is_validated: flag,
  ot_status: z.enum(['none', 'pending', 'approved', 'rejected']).optional().catch(undefined),
  /** Quick filters: days that were late / left early / worked short / had overtime / still running or auto-closed. */
  /** The "To Confirm" tab: closed days nobody has confirmed yet. */
  to_confirm: flag,
  flag: z.enum(['late', 'early_out', 'short', 'overtime', 'running', 'auto_closed']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20).catch(20),
});
export type AttendanceQuery = z.infer<typeof attendanceQuerySchema>;

export const validateDaysSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1, 'Select at least one day').max(200),
  validated: z.boolean(),
});

/** One check-in → check-out pair, in the company's time zone. */
const sessionShape = {
  check_in_date: isoDate, check_in_time: time, check_out_date: isoDate, check_out_time: time,
};
export const editSessionSchema = z.object(sessionShape);
export const createDaySchema = z.object({
  employee_id: z.number().int().positive(),
  attendance_date: isoDate,
  ...sessionShape,
  notes: z.string().trim().max(500).optional(),
});
export type SessionInput = z.infer<typeof editSessionSchema>;
export type CreateDayInput = z.infer<typeof createDaySchema>;
