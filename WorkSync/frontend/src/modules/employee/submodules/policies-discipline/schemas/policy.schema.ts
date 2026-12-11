import { z } from 'zod';
import { isRichTextEmpty } from '@/components/common/rich-text';
import { POLICY_TITLE_MAX } from '../constants/policy.constants';

/** Horilla "Policy Creation": Title, Body (rich text), Attachments and who sees it. Not for everyone needs at least one employee, department or job position. */
export const policySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(POLICY_TITLE_MAX, `Use at most ${POLICY_TITLE_MAX} characters`),
  body: z.string().refine((value) => !isRichTextEmpty(value), 'Body is required'),
  is_visible_to_all: z.boolean(),
  employee_ids: z.array(z.number()),
  department_ids: z.array(z.number()),
  job_position_ids: z.array(z.number()),
  publish: z.boolean(),
  files: z.array(z.instanceof(File)),
  removed_file_ids: z.array(z.number()),
}).superRefine((value, context) => {
  if (!value.is_visible_to_all && !value.employee_ids.length && !value.department_ids.length && !value.job_position_ids.length) {
    context.addIssue({ code: 'custom', path: ['employee_ids'], message: 'Choose at least one employee, department or job position' });
  }
});
export type PolicyValues = z.infer<typeof policySchema>;
