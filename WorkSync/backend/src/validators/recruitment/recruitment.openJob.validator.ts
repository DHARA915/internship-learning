import { z } from 'zod';
import { EMPLOYMENT_TYPES, OPEN_JOB_STATUSES } from '../../types/recruitment/recruitment.types.js';
import { richTextToPlain, sanitizeRichText } from '../../utils/sanitizeHtml.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const optionalIdField = z.number().int().positive().nullish().transform((value) => value ?? null);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);
/** The job description is written in the rich-text editor: the HTML is cleaned here (scripts, handlers and bad links removed) and an empty editor ("<p></p>") is stored as nothing. */
const optionalRichText = (max: number) => z.string().max(max, `Use at most ${max} characters`).nullish().transform((html) => {
  const clean = html ? sanitizeRichText(html) : '';
  return richTextToPlain(clean) ? clean : null;
});
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const requiredIsoDate = z.string({ error: 'Enter the application closing date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');

/** Open Jobs list: search, status/department/position/employment-type filters, closing-date range and paging. */
export const openJobQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(OPEN_JOB_STATUSES).optional().catch(undefined),
  is_published: z.enum(['true', 'false']).optional().catch(undefined),
  department_id: optionalId,
  job_position_id: optionalId,
  employment_type: z.enum(EMPLOYMENT_TYPES).optional().catch(undefined),
  closing_from: isoDate.optional().catch(undefined),
  closing_to: isoDate.optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type OpenJobQuery = z.infer<typeof openJobQuerySchema>;

const experienceRange = (value: { experience_min: number | null; experience_max: number | null }, context: z.RefinementCtx) => {
  if (value.experience_min !== null && value.experience_max !== null && value.experience_max < value.experience_min) {
    context.addIssue({ code: 'custom', path: ['experience_max'], message: 'The maximum cannot be below the minimum' });
  }
};
const salaryRange = (value: { salary_min: number | null; salary_max: number | null }, context: z.RefinementCtx) => {
  if (value.salary_min !== null && value.salary_max !== null && value.salary_max < value.salary_min) {
    context.addIssue({ code: 'custom', path: ['salary_max'], message: 'The maximum cannot be below the minimum' });
  }
};
const optionalAmount = z.number().int().min(0).max(100_000_000).nullish().transform((value) => value ?? null);

/** Create and edit share the same shape; `status` moves the job between Draft, Open and Closed (closing also unpublishes it). `is_published` has its own action (Publish), allowed only while the job is open. */
export const openJobSchema = z.object({
  title: z.string({ error: 'Enter the job title' }).trim().min(1, 'Enter the job title').max(150, 'Use at most 150 characters'),
  department_id: optionalIdField,
  job_position_id: optionalIdField,
  vacancies: z.number({ error: 'Enter how many vacancies' }).int('Use a whole number').min(1, 'Enter at least 1 vacancy').max(999, 'Use at most 999 vacancies'),
  employment_type: z.enum(EMPLOYMENT_TYPES, { error: 'Choose the employment type' }),
  status: z.enum(OPEN_JOB_STATUSES, { error: 'Choose a status' }),
  location: optionalText(150),
  experience_min: z.number({ error: 'Enter the minimum years of experience' }).int('Use a whole number of years').min(0, 'Enter at least 0 years').max(60, 'Use at most 60 years'),
  experience_max: z.number().int().min(0).max(60).nullish().transform((value) => value ?? null),
  salary_min: optionalAmount,
  salary_max: optionalAmount,
  description: optionalRichText(20000),
  requirements: optionalText(5000),
  closing_date: requiredIsoDate,
}).superRefine(experienceRange).superRefine(salaryRange);
export type OpenJobInput = z.infer<typeof openJobSchema>;

export const openJobPublishSchema = z.object({ is_published: z.boolean({ error: 'Say whether to publish it' }) });
export type OpenJobPublishInput = z.infer<typeof openJobPublishSchema>;
