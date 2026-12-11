import { z } from 'zod';
import { MIN_OVERTIME_MINUTES, formatHoursMinutes, parseHoursMinutes } from '../../../shared/attendance.format';

/** What the chosen day says about its overtime (read from the server while the form is filled). */
export interface OvertimeRules {
  editing: boolean;
  /** The day has an attendance record. */
  hasDay: boolean;
  /** The overtime the day really has, in minutes: the request can lower it, never raise it. */
  available: number;
  /** The day's overtime is already approved (a new request is refused). */
  alreadyApproved: boolean;
}

export interface OvertimeValues { date: string; overtime: string; description: string }

/** Overtime request: the day, the hours (HH:MM, at least 30 minutes, at most the day's own overtime) and why. The server checks every rule again. */
export const overtimeRequestSchema = (rules: OvertimeRules) => z.object({
  date: z.string().min(1, 'Attendance date is required'),
  overtime: z.string(),
  description: z.string().trim().min(1, 'Request description is required'),
}).superRefine((value, context) => {
  const problem = (message: string) => context.addIssue({ code: 'custom', path: ['overtime'], message });
  const minutes = parseHoursMinutes(value.overtime);
  if (value.date && !rules.hasDay) problem('There is no attendance on this day.');
  else if (rules.hasDay && !rules.editing && rules.alreadyApproved) problem('Overtime for this day is already approved.');
  else if (rules.hasDay && rules.available <= 0) problem('There is no overtime on this day.');
  else if (minutes === null || minutes < MIN_OVERTIME_MINUTES) problem(`Overtime must be at least ${MIN_OVERTIME_MINUTES} minutes, for example 00:30 or 01:30`);
  else if (rules.hasDay && minutes > rules.available) problem(`At most ${formatHoursMinutes(rules.available)}: the overtime on this day.`);
});
