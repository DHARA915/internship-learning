import { z } from 'zod';
import { RECRUITMENT_STATUSES, STAGE_TYPES } from '../../types/recruitment/recruitment.types.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const employeeIds = z.array(z.number().int().positive()).max(50, 'Use at most 50 managers').default([]);

/** Recruitments list: search, status/open-job filters and paging. */
export const recruitmentQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(RECRUITMENT_STATUSES).optional().catch(undefined),
  open_job_id: optionalId,
  // `yes` = the Recruitments tab: a recruitment whose job is open but unpublished (paused) is not listed there; closed ones stay as history.
  published: z.enum(['yes']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type RecruitmentQuery = z.infer<typeof recruitmentQuerySchema>;

/**
 * A pipeline stage written inside the recruitment form. Its order is its place in the list. `id` is set for a stage the recruitment already has (kept, renamed or
 * re-ordered); a stage without one is new, and a saved stage missing from the list is removed (refused while candidates are in it).
 */
export const recruitmentStageDraftSchema = z.object({
  id: id.optional(),
  name: z.string({ error: 'Enter the stage name' }).trim().min(1, 'Enter the stage name').max(100, 'Use at most 100 characters'),
  stage_type: z.enum(STAGE_TYPES, { error: 'Choose a stage type' }),
  manager_ids: employeeIds,
});
const stageDrafts = z.array(recruitmentStageDraftSchema).min(1, 'Add at least one stage').max(30, 'Use at most 30 stages').optional();
export type RecruitmentStageDraft = z.infer<typeof recruitmentStageDraftSchema>;

/** Opens a recruitment for an Open Job. The job cannot be changed afterwards; its closing date is the recruitment's own application deadline. */
export const recruitmentCreateSchema = z.object({
  open_job_id: id,
  title: z.string({ error: 'Enter a title' }).trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: optionalText(5000),
  start_date: isoDate.nullish().transform((value) => value || null),
  manager_ids: employeeIds,
  /** The pipeline written in the form. Left out, the recruitment starts from the Stage Templates. */
  stages: stageDrafts,
});
export type RecruitmentCreateInput = z.infer<typeof recruitmentCreateSchema>;

/** Editing: everything but the job and the status. A recruitment is Open while its job is Open and Closed otherwise (the job service sets it), so there is no status to send. */
export const recruitmentUpdateSchema = z.object({
  title: recruitmentCreateSchema.shape.title,
  description: optionalText(5000),
  start_date: isoDate.nullish().transform((value) => value || null),
  manager_ids: employeeIds,
  /** The whole pipeline in its new order. Left out, the stages stay as they are. */
  stages: stageDrafts,
});
export type RecruitmentUpdateInput = z.infer<typeof recruitmentUpdateSchema>;

/** One pipeline stage: create and edit share this shape. */
export const recruitmentStageSchema = z.object({
  name: z.string({ error: 'Enter the stage name' }).trim().min(1, 'Enter the stage name').max(100, 'Use at most 100 characters'),
  stage_type: z.enum(STAGE_TYPES, { error: 'Choose a stage type' }),
  sequence: z.number().int().min(1).optional(),
  manager_ids: employeeIds,
});
export type RecruitmentStageInput = z.infer<typeof recruitmentStageSchema>;

/** Dragging a stage into a new order: the whole pipeline's stage ids, in their new order. */
export const recruitmentStageReorderSchema = z.object({
  stage_ids: z.array(id).min(1, 'Choose the new stage order'),
});
export type RecruitmentStageReorderInput = z.infer<typeof recruitmentStageReorderSchema>;
