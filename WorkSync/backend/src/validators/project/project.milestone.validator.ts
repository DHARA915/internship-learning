import { z } from 'zod';
import { MILESTONE_STATUSES } from '../../types/project/project.types.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');

/** Milestones list: search, project/status filters and paging. `view`: "own" (every project you belong to) or "team" (only ones you manage). */
export const milestoneQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  project_id: optionalId,
  status: z.enum(MILESTONE_STATUSES).optional().catch(undefined),
  view: z.enum(['own', 'team']).catch('own').default('own'),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type MilestoneQuery = z.infer<typeof milestoneQuerySchema>;

/** Opens a milestone inside a project. The project cannot be changed afterwards. */
export const milestoneCreateSchema = z.object({
  project_id: id,
  title: z.string({ error: 'Enter a title' }).trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: optionalText(5000),
  due_date: isoDate.nullish().transform((value) => value || null),
  status: z.enum(MILESTONE_STATUSES).default('pending'),
});
export type MilestoneCreateInput = z.infer<typeof milestoneCreateSchema>;

/** Editing: everything but the project. */
export const milestoneUpdateSchema = milestoneCreateSchema.omit({ project_id: true });
export type MilestoneUpdateInput = z.infer<typeof milestoneUpdateSchema>;
