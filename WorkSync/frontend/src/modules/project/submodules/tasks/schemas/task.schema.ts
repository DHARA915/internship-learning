import { z } from 'zod';

/** A task as the form holds it: numbers and ids are typed text, matching the server's rules so a mistake shows under its field before anything is sent. */
export const taskSchema = (projectRequired: boolean) => z.object({
  project_id: z.string(),
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  status: z.string().min(1, 'Choose a status'),
  priority: z.string().min(1, 'Choose a priority'),
  assignee_id: z.string(),
  due_date: z.string(),
}).superRefine((value, context) => {
  if (projectRequired && !value.project_id) context.addIssue({ code: 'custom', path: ['project_id'], message: 'Choose the project this task belongs to' });
});

export interface TaskValues {
  project_id: string; title: string; description: string; status: string; priority: string; assignee_id: string; due_date: string;
}

export const subtaskSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
});
export interface SubtaskValues { title: string }
