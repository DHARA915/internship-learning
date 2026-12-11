import { z } from 'zod';

export const DESCRIPTION_MAX = 255;

/**
 * Horilla "Take An Action": Employees, Action, Description, Start date and, for a suspension, its length in whole days or in hours (HH:MM).
 * One attachment (a new file, or the saved one kept) rides along with the form.
 */
export const disciplinarySchema = (suspension: boolean) => z.object({
  employee_ids: z.array(z.string()).min(1, 'Choose at least one employee'),
  action_type_id: z.string().min(1, 'Action is required'),
  description: z.string().trim().min(1, 'Description is required'),
  start_date: z.string().min(1, 'Start date is required'),
  unit_in: z.enum(['days', 'hours']),
  days: z.string(),
  hours: z.string(),
  attachment: z.instanceof(File).nullable(),
  keep_saved_attachment: z.boolean(),
}).superRefine((value, context) => {
  if (!suspension) return;
  if (value.unit_in === 'days' && !(Number(value.days) >= 1 && Number.isInteger(Number(value.days)))) context.addIssue({ code: 'custom', path: ['days'], message: 'Enter at least 1 day' });
  if (value.unit_in === 'hours') {
    if (!/^\d{1,3}:[0-5]\d$/.test(value.hours.trim())) context.addIssue({ code: 'custom', path: ['hours'], message: 'Use HH:MM' });
    else if (/^0+:00$/.test(value.hours.trim())) context.addIssue({ code: 'custom', path: ['hours'], message: 'Enter more than 00:00' });
  }
});
export type DisciplinaryValues = z.infer<ReturnType<typeof disciplinarySchema>>;
