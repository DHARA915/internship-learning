import { z } from 'zod';
import { optionalId } from './leave.fields.js';

const thisMonth = () => new Date().toISOString().slice(0, 7);

/** Leave Calendar: one month of leave, for me (`own`) or the people my scope reaches except me (`team`). */
export const leaveCalendarQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM').default(thisMonth).catch(thisMonth),
  view: z.enum(['own', 'team']).default('own').catch('own'),
  employee_id: optionalId,
  department_id: optionalId,
});
export type LeaveCalendarQuery = z.infer<typeof leaveCalendarQuerySchema>;

/** Who is on leave on one day. */
export const leaveCalendarDayQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  view: z.enum(['own', 'team']).default('own').catch('own'),
  employee_id: optionalId,
  department_id: optionalId,
});
export type LeaveCalendarDayQuery = z.infer<typeof leaveCalendarDayQuerySchema>;
