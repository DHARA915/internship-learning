import { z } from 'zod';

export { bulkIdsSchema } from './employee.shiftRequest.validator.js';

export const DOCUMENT_FORMATS = ['any', 'pdf', 'txt', 'docx', 'xlsx', 'jpg', 'png'] as const;
export const ITEM_STATUSES = ['requested', 'approved', 'rejected'] as const;

const id = z.coerce.number().int().positive();
const isoDate = z.string({ error: 'Enter a valid date' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date');
const version = z.coerce.number().int().positive().optional();
const optionalId = id.optional().catch(undefined);
const blankToNull = (value: unknown) => (value === '' || value === undefined ? null : value);

/** Create / Edit Document Request (Horilla: title, employees, format, max size, description). */
export const documentRequestSchema = z.object({
  title: z.string({ error: 'Title is required' }).trim().min(1, 'Title is required').max(150, 'Use at most 150 characters'),
  employee_ids: z.array(id, { error: 'Select at least one employee' }).min(1, 'Select at least one employee').max(1000),
  format: z.enum(DOCUMENT_FORMATS, { error: 'Choose a format' }).default('any'),
  max_size_mb: z.preprocess(blankToNull, z.coerce.number({ error: 'Enter a size in MB' }).int('Enter whole MB').min(1, 'At least 1 MB').max(10, 'At most 10 MB').nullable()).default(null),
  description: z.preprocess(blankToNull, z.string().trim().max(255, 'Use at most 255 characters').nullable()).default(null),
  version,
});
export type DocumentRequestInput = z.infer<typeof documentRequestSchema>;

/** Upload / edit a document (multipart text fields next to the file). */
export const documentUploadSchema = z.object({
  issue_date: z.preprocess(blankToNull, isoDate.nullable()).default(null),
  expiry_date: z.preprocess(blankToNull, isoDate.nullable()).default(null),
  version,
}).refine((value) => !value.issue_date || value.issue_date <= new Date().toISOString().slice(0, 10), { path: ['issue_date'], message: 'Issue date cannot be in the future' })
  .refine((value) => !value.issue_date || !value.expiry_date || value.expiry_date >= value.issue_date, { path: ['expiry_date'], message: 'Expiry date must be on or after the issue date' });

export const rejectSchema = z.object({
  reason: z.string({ error: 'Reason is required' }).trim().min(1, 'Reason is required').max(255, 'Use at most 255 characters'),
  version,
});
export const versionSchema = z.object({ version });
export const bulkRejectSchema = z.object({ ids: z.array(id).min(1).max(500), reason: rejectSchema.shape.reason });

/** List filters (search is done in the browser: titles, or names inside the open groups). */
export const documentRequestQuerySchema = z.object({
  status: z.enum(ITEM_STATUSES).optional().catch(undefined),
  /** Requested items: with or without a file yet. */
  submitted: z.enum(['true', 'false']).optional().catch(undefined),
  format: z.enum(DOCUMENT_FORMATS).optional().catch(undefined),
  employee_id: optionalId,
  name_or_badge: z.string().trim().max(100).optional().catch(undefined),
  /** Work Info (Horilla's filter). */
  department_id: optionalId,
  job_position_id: optionalId,
  job_role_id: optionalId,
  shift_id: optionalId,
  work_type_id: optionalId,
  reporting_manager_id: optionalId,
  company_id: optionalId,
  is_active: z.enum(['true', 'false']).optional().catch(undefined),
  gender: z.enum(['Male', 'Female', 'Other']).optional().catch(undefined),
  /** Document Request: comma-separated request ids. */
  request_ids: z.string().regex(/^\d+(,\d+)*$/).optional().catch(undefined),
});
export type DocumentRequestQuery = z.infer<typeof documentRequestQuerySchema>;
