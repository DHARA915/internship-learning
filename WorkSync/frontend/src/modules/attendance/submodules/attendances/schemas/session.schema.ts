import { z } from 'zod';

/** HR adds a missed day ("create": the employee and the date too) or corrects one check-in / check-out of a day ("edit"). The server checks overlaps, the future and the 24 hour limit. */
export const sessionSchema = (creating: boolean) => z.object({
  employee_id: z.string(),
  attendance_date: z.string(),
  notes: z.string(),
  check_in_date: z.string().min(1, 'Required'),
  check_in_time: z.string().min(1, 'Required'),
  check_out_date: z.string().min(1, 'Required'),
  check_out_time: z.string().min(1, 'Required'),
}).superRefine((value, context) => {
  if (!creating) return;
  if (!value.employee_id) context.addIssue({ code: 'custom', path: ['employee_id'], message: 'Employee is required' });
  if (!value.attendance_date) context.addIssue({ code: 'custom', path: ['attendance_date'], message: 'Attendance date is required' });
});
export interface SessionFormValues { employee_id: string; attendance_date: string; notes: string; check_in_date: string; check_in_time: string; check_out_date: string; check_out_time: string }
