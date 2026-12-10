import { z } from 'zod';
import { id, isoDate, optionalId } from './leave.fields.js';

const breakdown = z.enum(['full', 'first_half', 'second_half'], { error: 'Choose full day, first half or second half' }).default('full');
const optionalDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);

/** My Leave Requests list. */
export const myRequestQuerySchema = z.object({
  status: z.enum(['requested', 'approved', 'rejected', 'cancelled']).optional().catch(undefined),
  leave_type_id: optionalId,
  date_from: optionalDate,
  date_to: optionalDate,
  page: z.coerce.number().int().min(1).default(1).catch(1),
  per_page: z.coerce.number().int().min(1).max(200).default(20).catch(20),
});
export type MyRequestQuery = z.infer<typeof myRequestQuerySchema>;

/** The dates and type of a request: what the day count and every rule are worked out from. */
const datesShape = {
  leave_type_id: id.refine(() => true, 'Choose a leave type'),
  start_date: isoDate('Start date'),
  end_date: isoDate('End date'),
  start_breakdown: breakdown,
  end_breakdown: breakdown,
};

/** Apply for leave (and change a request): the type, the dates, the reason, and whether to drop the saved attachment. */
export const leaveRequestSchema = z.object({
  ...datesShape,
  description: z.string({ error: 'Description is required' }).trim().min(1, 'Description is required').max(1000, 'Use at most 1000 characters'),
  remove_attachment: z.boolean().optional(),
}).superRefine((value, context) => {
  if (value.end_date < value.start_date) context.addIssue({ code: 'custom', path: ['end_date'], message: 'End date cannot be before the start date' });
});
export type LeaveRequestInput = z.infer<typeof leaveRequestSchema>;

/** The live check while the form is filled: the same dates and type, nothing else. `exclude_id` is the request being changed. */
export const previewQuerySchema = z.object({ ...datesShape, exclude_id: optionalId });
export type PreviewQuery = z.infer<typeof previewQuerySchema>;
