import { z } from 'zod';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const hours = z.coerce.number({ error: 'Enter the hours' }).positive('Enter a number greater than 0').max(24, 'Use at most 24 hours a day');

/** Timesheets list: search (task title or employee name), project/task filters, a date range and paging. */
export const timesheetQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  project_id: optionalId,
  task_id: optionalId,
  date_from: isoDate.optional().catch(undefined),
  date_to: isoDate.optional().catch(undefined),
  view: z.enum(['own', 'team']).catch('own').default('own'),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type TimesheetQuery = z.infer<typeof timesheetQuerySchema>;

/** Logs hours against a task. The task (and the employee logging the time) cannot be changed afterwards. */
export const timesheetCreateSchema = z.object({
  task_id: id,
  date: isoDate,
  hours,
  note: z.string().trim().max(2000, 'Use at most 2000 characters').nullish().transform((text) => text || null),
});
export type TimesheetCreateInput = z.infer<typeof timesheetCreateSchema>;

/** Editing: everything but the task. */
export const timesheetUpdateSchema = timesheetCreateSchema.omit({ task_id: true });
export type TimesheetUpdateInput = z.infer<typeof timesheetUpdateSchema>;
