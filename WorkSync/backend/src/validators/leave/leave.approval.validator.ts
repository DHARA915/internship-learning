import { z } from 'zod';
import { optionalId } from './leave.fields.js';

const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const note = z.string().trim().max(500, 'Use at most 500 characters').nullish().transform((text) => text || null);

/** Leave Requests list (the people the approver's scope reaches). */
export const approvalQuerySchema = z.object({
  status: z.enum(['requested', 'approved', 'rejected', 'cancelled']).optional().catch(undefined),
  leave_type_id: optionalId,
  employee_id: optionalId,
  name_or_badge: z.string().trim().max(100).optional(),
  date_from: optionalDate,
  date_to: optionalDate,
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20).catch(20),
});
export type ApprovalQuery = z.infer<typeof approvalQuerySchema>;

/** Approve: an optional note the employee can read. */
export const approveSchema = z.object({ reason: note });
/** Reject: the employee reads why, so a reason is required. */
export const rejectSchema = z.object({ reason: z.string({ error: 'Reason is required' }).trim().min(1, 'Reason is required').max(500, 'Use at most 500 characters') });
/** HR cancels approved leave: an optional reason. */
export const cancelSchema = z.object({ reason: note });
/** Decide many at once. The reason is required for a reject (the service checks). */
export const bulkSchema = z.object({
  ids: z.array(z.number().int().positive(), { error: 'Select at least one request' }).min(1, 'Select at least one request').max(200, 'Select at most 200 requests').transform((chosen) => [...new Set(chosen)]),
  reason: note,
});
