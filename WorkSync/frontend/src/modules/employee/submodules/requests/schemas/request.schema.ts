import { z } from 'zod';
import { todayIso } from '../hooks/useRequestForm';

/** What decides a request form's rules besides its values. */
export interface RequestRules {
  /** The Super Admin may ask for a date in the past. */
  superAdmin: boolean;
  /** Editing keeps the date it already has, even if it is now past. */
  editing: boolean;
}

/** The fields every work type, shift and swap request has. */
export const requestFields = {
  employee_id: z.string().min(1, 'Employee is required'),
  requested_date: z.string().min(1, 'Requested date is required'),
  requested_till: z.string(),
  is_permanent: z.boolean(),
  description: z.string().trim().min(1, 'Description is required'),
};
export interface RequestFormValues { employee_id: string; requested_date: string; requested_till: string; is_permanent: boolean; description: string }

/** The dates every request shares: no past date unless Super Admin or editing, and a temporary one needs a "till" on or after the date. */
export function checkRequestPeriod(value: Pick<RequestFormValues, 'requested_date' | 'requested_till' | 'is_permanent'>, rules: RequestRules, context: z.RefinementCtx): void {
  const problem = (path: 'requested_date' | 'requested_till', message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (value.requested_date && !rules.superAdmin && !rules.editing && value.requested_date < todayIso()) problem('requested_date', "The requested date can't be in the past");
  if (value.is_permanent) return;
  if (!value.requested_till) problem('requested_till', 'Requested till is required for a temporary request');
  else if (value.requested_date && value.requested_till < value.requested_date) problem('requested_till', 'Requested till must be on or after the requested date');
}

export const workTypeRequestSchema = (rules: RequestRules) => z.object({ ...requestFields, work_type_id: z.string().min(1, 'Requesting work type is required') })
  .superRefine((value, context) => checkRequestPeriod(value, rules, context));
export type WorkTypeRequestValues = RequestFormValues & { work_type_id: string };

/** A swap (Shift Allocations) also needs the colleague who takes over the shift. */
export const shiftRequestSchema = (rules: RequestRules, swap: boolean) => z.object({ ...requestFields, shift_id: z.string().min(1, 'Requesting shift is required'), reallocate_to: z.string() })
  .superRefine((value, context) => {
    checkRequestPeriod(value, rules, context);
    if (swap && !value.reallocate_to) context.addIssue({ code: 'custom', path: ['reallocate_to'], message: 'Choose the employee who takes over the shift' });
  });
export type ShiftRequestValues = RequestFormValues & { shift_id: string; reallocate_to: string };

/** Horilla "Document Request": a title, the employees asked, the format and an optional size limit in whole megabytes. */
export const documentRequestSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  employee_ids: z.array(z.string()).min(1, 'Select at least one employee'),
  format: z.enum(['any', 'pdf', 'txt', 'docx', 'xlsx', 'jpg', 'png']),
  max_size_mb: z.string().refine((value) => value === '' || (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 10), 'Enter a whole number from 1 to 10'),
  description: z.string(),
});
export type DocumentRequestValues = z.infer<typeof documentRequestSchema>;

/** Horilla "Upload File": the file (optional when one is already saved, which stays), Issue Date and Expiry Date. */
export const documentUploadSchema = (hasSavedFile: boolean) => z.object({
  file: z.array(z.instanceof(File)),
  issue_date: z.string(),
  expiry_date: z.string(),
}).superRefine((value, context) => {
  if (!value.file.length && !hasSavedFile) context.addIssue({ code: 'custom', path: ['file'], message: 'Choose a file to upload' });
  if (value.issue_date && value.issue_date > new Date().toISOString().slice(0, 10)) context.addIssue({ code: 'custom', path: ['issue_date'], message: 'Issue date cannot be in the future' });
  if (value.issue_date && value.expiry_date && value.expiry_date < value.issue_date) context.addIssue({ code: 'custom', path: ['expiry_date'], message: 'Expiry date must be on or after the issue date' });
});
export interface DocumentUploadValues { file: File[]; issue_date: string; expiry_date: string }
