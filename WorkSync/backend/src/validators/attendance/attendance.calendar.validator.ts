import { z } from 'zod';

const optionalId = z.coerce.number().int().positive().optional().catch(undefined);
const thisMonth = () => new Date().toISOString().slice(0, 7);

/** Attendance Calendar: one month of Confirmed days, for me (`own`) or the people my scope reaches except me (`team`). */
export const calendarQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM').default(thisMonth).catch(thisMonth),
  view: z.enum(['own', 'team']).default('own').catch('own'),
  employee_id: optionalId,
  department_id: optionalId,
});
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;

/** The people who worked and were Confirmed on one day. */
export const calendarDayQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  view: z.enum(['own', 'team']).default('own').catch('own'),
  employee_id: optionalId,
  department_id: optionalId,
});
export type CalendarDayQuery = z.infer<typeof calendarDayQuerySchema>;
