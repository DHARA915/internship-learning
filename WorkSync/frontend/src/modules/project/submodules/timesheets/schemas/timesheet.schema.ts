import { z } from 'zod';

/** A timesheet entry as the form holds it. */
export const timesheetSchema = (taskRequired: boolean) => z.object({
  task_id: z.string(),
  date: z.string().min(1, 'Choose a date'),
  hours: z.string().min(1, 'Enter the hours').refine((value) => {
    const number = Number(value);
    return !Number.isNaN(number) && number > 0 && number <= 24;
  }, 'Enter a number between 0 and 24'),
  note: z.string().max(2000, 'Use at most 2000 characters'),
}).superRefine((value, context) => {
  if (taskRequired && !value.task_id) context.addIssue({ code: 'custom', path: ['task_id'], message: 'Choose the task this time was spent on' });
});

export interface TimesheetValues { task_id: string; date: string; hours: string; note: string }
