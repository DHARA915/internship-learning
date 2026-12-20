import { z } from 'zod';
import { PROJECT_STATUSES } from '../../types/project/project.types.js';

const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const employeeIds = z.array(z.number().int().positive()).max(50, 'Use at most 50 people');

/** Projects list: search, status filter and paging. */
export const projectQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(PROJECT_STATUSES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type ProjectQuery = z.infer<typeof projectQuerySchema>;

/** Create and edit share this shape: a title, dates, status and the project's managers and members. */
export const projectSchema = z.object({
  title: z.string({ error: 'Enter a title' }).trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: optionalText(5000),
  start_date: isoDate.nullish().transform((value) => value || null),
  end_date: isoDate.nullish().transform((value) => value || null),
  status: z.enum(PROJECT_STATUSES).default('ongoing'),
  manager_ids: employeeIds.default([]),
  member_ids: employeeIds.default([]),
}).superRefine((value, context) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    context.addIssue({ code: 'custom', path: ['end_date'], message: `The end date is before the start date (${value.start_date}). Choose a later date.` });
  }
  const overlap = value.manager_ids.filter((id) => value.member_ids.includes(id));
  if (overlap.length) context.addIssue({ code: 'custom', path: ['member_ids'], message: 'A person is either a manager or a member, not both.' });
});
export type ProjectInput = z.infer<typeof projectSchema>;
