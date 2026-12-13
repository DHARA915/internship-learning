import { z } from 'zod';

/**
 * Horilla "Employee Shift Schedule": a schedule is created for several days at once (`days`), but edited one day
 * at a time (`day`). Automatic Check Out Time is required only while Enable Automatic Check Out is on.
 */
export const shiftScheduleSchema = (editing: boolean) => z.object({
  shift_id: z.string().trim().min(1, 'Shift is required'),
  minimum_working_hours: z.string().trim().min(1, 'Minimum Working Hours is required').max(5),
  start_time: z.string().trim().min(1, 'Start Time is required'),
  end_time: z.string().trim().min(1, 'End Time is required'),
  is_night_shift: z.boolean(),
  auto_checkout: z.boolean(),
  auto_checkout_time: z.string(),
  day: z.string(),
  days: z.array(z.string()),
}).superRefine((values, context) => {
  if (values.auto_checkout && !values.auto_checkout_time.trim()) {
    context.addIssue({ code: 'custom', path: ['auto_checkout_time'], message: 'Automatic Check Out Time is required' });
  }
  if (editing) {
    if (!values.day.trim()) context.addIssue({ code: 'custom', path: ['day'], message: 'Day is required' });
  } else if (values.days.length === 0) {
    context.addIssue({ code: 'custom', path: ['days'], message: 'Day is required' });
  }
});
export type ShiftScheduleValues = z.infer<ReturnType<typeof shiftScheduleSchema>>;
