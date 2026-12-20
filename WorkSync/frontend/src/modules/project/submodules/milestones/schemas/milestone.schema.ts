import { z } from 'zod';

/** A milestone as the form holds it. */
export const milestoneSchema = (projectRequired: boolean) => z.object({
  project_id: z.string(),
  title: z.string().trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: z.string().max(5000, 'Use at most 5000 characters'),
  due_date: z.string(),
  status: z.string().min(1, 'Choose a status'),
}).superRefine((value, context) => {
  if (projectRequired && !value.project_id) context.addIssue({ code: 'custom', path: ['project_id'], message: 'Choose the project this milestone belongs to' });
});

export interface MilestoneValues { project_id: string; title: string; description: string; due_date: string; status: string }
