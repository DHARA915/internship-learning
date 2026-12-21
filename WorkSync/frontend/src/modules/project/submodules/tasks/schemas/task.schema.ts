import { z } from 'zod';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A task as the form holds it: numbers and ids are typed text, matching the server's rules so a mistake shows under its field before
 * anything is sent. `previousDueDate` is the task's own due date when editing (omit it on create): a due date left unchanged is never
 * blocked just because it has since lapsed into the past, only a newly entered or newly changed one is checked.
 */
export const taskSchema = (projectRequired: boolean, previousDueDate?: string | null) => z.object({
  project_id: z.string(),
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  status: z.string().min(1, 'Choose a status'),
  priority: z.string().min(1, 'Choose a priority'),
  assignee_id: z.string(),
  due_date: z.string(),
}).superRefine((value, context) => {
  if (projectRequired && !value.project_id) context.addIssue({ code: 'custom', path: ['project_id'], message: 'Choose the project this task belongs to' });
  if (value.due_date && value.due_date !== (previousDueDate ?? '') && value.due_date < today()) {
    context.addIssue({ code: 'custom', path: ['due_date'], message: `The due date (${value.due_date}) is in the past. Choose today or a later date.` });
  }
});

export interface TaskValues {
  project_id: string; title: string; description: string; status: string; priority: string; assignee_id: string; due_date: string;
}

export const subtaskSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
});
export interface SubtaskValues { title: string }
