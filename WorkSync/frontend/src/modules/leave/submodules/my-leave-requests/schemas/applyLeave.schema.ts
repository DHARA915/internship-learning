import { z } from 'zod';

/** What the chosen leave type and the live check decide about the form while it is filled. */
export interface ApplyLeaveRules {
  /** The message to show when the request needs an attachment (the type always asks, or the days counted pass its limit); null when none is needed. */
  attachmentMessage: string | null;
  /** The request being edited already has a saved attachment that is kept unless it is removed. */
  hasSavedAttachment: boolean;
}

export interface ApplyLeaveValues {
  leave_type_id: string; start_date: string; end_date: string; start_breakdown: 'full' | 'first_half' | 'second_half'; end_breakdown: 'full' | 'first_half' | 'second_half';
  description: string; attachment: File[]; keep_saved_attachment: boolean;
}

/** Apply for leave, or change a request. */
export const applyLeaveSchema = (rules: ApplyLeaveRules) => z.object({
  leave_type_id: z.string().min(1, 'Choose a leave type'),
  start_date: z.string().min(1, 'Start date is required'),
  end_date: z.string().min(1, 'End date is required'),
  start_breakdown: z.enum(['full', 'first_half', 'second_half']),
  end_breakdown: z.enum(['full', 'first_half', 'second_half']),
  description: z.string().trim().min(1, 'Description is required'),
  attachment: z.array(z.instanceof(File)),
  keep_saved_attachment: z.boolean(),
}).superRefine((value, context) => {
  const problem = (path: keyof ApplyLeaveValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (value.start_date && value.end_date && value.end_date < value.start_date) problem('end_date', 'End date cannot be before the start date');
  const saved = rules.hasSavedAttachment && value.keep_saved_attachment;
  if (rules.attachmentMessage && !value.attachment.length && !saved) problem('attachment', rules.attachmentMessage);
});
