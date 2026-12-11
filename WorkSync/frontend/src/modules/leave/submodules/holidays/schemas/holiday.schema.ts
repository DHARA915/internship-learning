import { z } from 'zod';

/** A public holiday: one or more days, yearly or one-off, for everyone or for chosen departments, job positions and employees (all held as text ids). */
export const holidaySchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  start_date: z.string().min(1, 'Start date is required'),
  end_date: z.string().min(1, 'End date is required'),
  is_recurring: z.boolean(),
  is_for_all: z.boolean(),
  company_id: z.string(),
  description: z.string(),
  department_ids: z.array(z.string()),
  job_position_ids: z.array(z.string()),
  employee_ids: z.array(z.string()),
}).superRefine((value, context) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) context.addIssue({ code: 'custom', path: ['end_date'], message: 'End date cannot be before the start date' });
  if (!value.is_for_all && !value.department_ids.length && !value.job_position_ids.length && !value.employee_ids.length) {
    context.addIssue({ code: 'custom', path: ['department_ids'], message: 'Choose at least one department, job position or employee' });
  }
});
export type HolidayValues = z.infer<typeof holidaySchema>;
