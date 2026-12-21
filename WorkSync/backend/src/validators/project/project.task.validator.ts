import { z } from 'zod';
import { TASK_PRIORITIES, TASK_STATUSES } from '../../types/project/project.types.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');

/** Tasks list: search, project/status/priority/assignee filters and paging. `view`: "own" (assigned to me) or "team" (every task of a project I manage). */
export const taskQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  project_id: optionalId,
  status: z.enum(TASK_STATUSES).optional().catch(undefined),
  priority: z.enum(TASK_PRIORITIES).optional().catch(undefined),
  assignee_id: optionalId,
  view: z.enum(['own', 'team']).catch('own').default('own'),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type TaskQuery = z.infer<typeof taskQuerySchema>;

/** Opens a task inside a project. The project cannot be changed afterwards. */
export const taskCreateSchema = z.object({
  project_id: id,
  title: z.string({ error: 'Enter a title' }).trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: optionalText(5000),
  status: z.enum(TASK_STATUSES).default('todo'),
  priority: z.enum(TASK_PRIORITIES).default('medium'),
  assignee_id: optionalId.transform((value) => value ?? null),
  due_date: isoDate.nullish().transform((value) => value || null),
});
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;

/** Editing: everything but the project and the status — the task's own manager edits its fields; moving its status is the assignee's job, through the dedicated status endpoint below. */
export const taskUpdateSchema = taskCreateSchema.omit({ project_id: true, status: true });
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

/** Moving a task on the Board: only its status changes. */
export const taskStatusSchema = z.object({ status: z.enum(TASK_STATUSES, { error: 'Choose a status' }) });
export type TaskStatusInput = z.infer<typeof taskStatusSchema>;

/** A checklist step on a task. */
export const subtaskCreateSchema = z.object({
  title: z.string({ error: 'Enter a title' }).trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
});
export type SubtaskCreateInput = z.infer<typeof subtaskCreateSchema>;

export const subtaskUpdateSchema = z.object({
  title: subtaskCreateSchema.shape.title.optional(),
  is_done: z.boolean().optional(),
});
export type SubtaskUpdateInput = z.infer<typeof subtaskUpdateSchema>;
