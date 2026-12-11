import { z } from 'zod';

/** What the chosen day says about the request (read from the server while the form is filled). */
export interface DayRequestRules {
  editing: boolean;
  /** Another request for this day is already waiting. */
  waiting: boolean;
  /** The employee is still checked in on this day. */
  running: boolean;
  /** The day is already Confirmed. */
  confirmed: boolean;
  /** The day is closed but not Confirmed: it can be confirmed as it is. */
  pending: boolean;
  /** The day has an attendance record at all. */
  hasDay: boolean;
}

export type AskType = 'confirmation' | 'attendance';
export interface DayRequestValues { date: string; type: AskType; reason: string; inDate: string; inTime: string; outDate: string; outTime: string }

/** "Ask about a day": confirm it as it is, or change its check-in / check-out. Both need a reason; the server checks every rule again. */
export const dayRequestSchema = (rules: DayRequestRules) => z.object({
  date: z.string(),
  type: z.enum(['confirmation', 'attendance']),
  reason: z.string().trim().min(1, 'Reason is required'),
  inDate: z.string(),
  inTime: z.string(),
  outDate: z.string(),
  outTime: z.string(),
}).superRefine((value, context) => {
  const problem = (path: keyof DayRequestValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  let dateProblem = false;
  const dateIssue = (message: string) => { dateProblem = true; problem('date', message); };
  if (!value.date) dateIssue('Attendance date is required');
  else if (!rules.editing) {
    if (rules.running) dateIssue('You are still checked in on this day. Check out first.');
    else if (rules.waiting) dateIssue('A request for this day is already waiting.');
    else if (rules.confirmed) dateIssue('This day is already confirmed and cannot be changed.');
  }
  if (value.type === 'confirmation' && !rules.editing && !dateProblem) {
    if (rules.hasDay && !rules.pending && !rules.confirmed) problem('type', 'This day cannot be confirmed yet.');
    else if (!rules.hasDay) problem('type', 'There is no attendance on this day to confirm.');
  }
  if (value.type !== 'attendance') return;
  const times = [['inDate', value.inDate], ['inTime', value.inTime], ['outDate', value.outDate], ['outTime', value.outTime]] as const;
  for (const [path, entry] of times) if (!entry) problem(path, 'Required');
  const length = new Date(`${value.outDate}T${value.outTime}`).getTime() - new Date(`${value.inDate}T${value.inTime}`).getTime();
  if (value.inTime && value.outTime && !(length >= 60_000)) problem('outTime', 'Check-out must be at least 1 minute after check-in');
});
