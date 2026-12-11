import { z } from 'zod';

/** A restricted leave period: dates when leave is blocked for everyone or chosen departments and job positions, minus the leave types still allowed (text ids). */
export const restrictedPeriodSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  start_date: z.string().min(1, 'Start date is required'),
  end_date: z.string().min(1, 'End date is required'),
  description: z.string(),
  department_ids: z.array(z.string()),
  job_position_ids: z.array(z.string()),
  allowed_leave_type_ids: z.array(z.string()),
}).superRefine((value, context) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) context.addIssue({ code: 'custom', path: ['end_date'], message: 'End date cannot be before the start date' });
});
export type RestrictedPeriodValues = z.infer<typeof restrictedPeriodSchema>;
