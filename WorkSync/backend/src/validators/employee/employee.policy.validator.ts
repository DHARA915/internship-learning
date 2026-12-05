import { z } from 'zod';

const id = z.coerce.number().int().positive();
const ids = (label: string) => z.array(id, { error: `Choose valid ${label}` }).max(500, `Choose at most 500 ${label}`).default([])
  .transform((a) => [...new Set(a)]);

/** Who sees a policy when it is not published to all. */
export const audienceSchema = z.object({
  employee_ids: ids('employees'),
  department_ids: ids('departments'),
  job_position_ids: ids('job positions'),
});
export type AudienceInput = z.infer<typeof audienceSchema>;

const EMPTY_AUDIENCE = 'Choose at least one employee, department or job position';
export const isEmptyAudience = (a: AudienceInput) => !a.employee_ids.length && !a.department_ids.length && !a.job_position_ids.length;

export const policySchema = z.object({
  title: z.string({ error: 'Title is required' }).trim().min(1, 'Title is required').max(200, 'Use at most 200 characters'),
  body: z.string({ error: 'Body is required' }).max(200_000, 'The policy text is too long'),
  is_visible_to_all: z.boolean().default(true),
  /** Only on create, and only with the publish permission. */
  is_published: z.boolean().optional(),
}).extend(audienceSchema.shape)
  // An audience is only needed (and kept) when the policy is not published to all.
  .superRefine((v, ctx) => {
    if (!v.is_visible_to_all && isEmptyAudience(v)) ctx.addIssue({ code: 'custom', path: ['employee_ids'], message: EMPTY_AUDIENCE });
  })
  .transform((v) => (v.is_visible_to_all ? { ...v, employee_ids: [], department_ids: [], job_position_ids: [] } : v));
export type PolicyInput = z.infer<typeof policySchema>;

export const publishSchema = z.object({ is_published: z.boolean({ error: 'Choose publish or unpublish' }) });

export const policyQuerySchema = z.object({ search: z.string().trim().max(100).optional() });
export type PolicyQuery = z.infer<typeof policyQuerySchema>;
