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
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type RecruitmentQuery = z.infer<typeof recruitmentQuerySchema>;

const dateRange = (value: { start_date: string | null; end_date: string | null }, context: z.RefinementCtx) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    context.addIssue({ code: 'custom', path: ['end_date'], message: 'The end date cannot be before the start date' });
  }
};

/** Opens a recruitment for an Open Job. The job cannot be changed afterwards. */
export const recruitmentCreateSchema = z.object({
  open_job_id: id,
  title: z.string({ error: 'Enter a title' }).trim().min(1, 'Enter a title').max(150, 'Use at most 150 characters'),
  description: optionalText(5000),
  start_date: isoDate.nullish().transform((value) => value || null),
  end_date: isoDate.nullish().transform((value) => value || null),
  manager_ids: employeeIds,
}).superRefine(dateRange);
export type RecruitmentCreateInput = z.infer<typeof recruitmentCreateSchema>;

/** Editing: everything but the job, plus `status` (closing a recruitment is done through the ordinary edit form). */
export const recruitmentUpdateSchema = z.object({
  title: recruitmentCreateSchema.shape.title,
  description: optionalText(5000),
  start_date: isoDate.nullish().transform((value) => value || null),
  end_date: isoDate.nullish().transform((value) => value || null),
  status: z.enum(RECRUITMENT_STATUSES, { error: 'Choose a status' }),
  manager_ids: employeeIds,
}).superRefine(dateRange);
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
