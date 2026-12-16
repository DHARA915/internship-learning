import { z } from 'zod';
import { INTERVIEW_MODES, INTERVIEW_STATUSES } from '../../types/recruitment/recruitment.types.js';

const id = z.coerce.number().int().positive();
const optionalId = id.optional().catch(undefined);
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((text) => text || null);

/** Interviews list: candidate/status filters and paging. "own" (a panelist) already sees only their own; this just narrows further. */
export const interviewQuerySchema = z.object({
  candidate_id: optionalId,
  status: z.enum(INTERVIEW_STATUSES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type InterviewQuery = z.infer<typeof interviewQuerySchema>;

const scheduledAt = z.string({ error: 'Choose when to interview' }).min(1, 'Choose when to interview')
  .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Choose a valid date and time');
const endsAt = z.string({ error: 'Choose when the interview ends' }).min(1, 'Choose when the interview ends')
  .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Choose a valid end time');
const MAX_INTERVIEW_MINUTES = 12 * 60;
/** The end must come after the start, and an interview is not longer than a working day's half. */
function checkLength(value: { scheduled_at: string; ends_at: string }, context: z.RefinementCtx) {
  const minutes = (new Date(value.ends_at).getTime() - new Date(value.scheduled_at).getTime()) / 60000;
  if (Number.isNaN(minutes)) return;
  if (minutes <= 0) context.addIssue({ code: 'custom', path: ['ends_at'], message: 'The interview must end after it starts.' });
  else if (minutes > MAX_INTERVIEW_MINUTES) context.addIssue({ code: 'custom', path: ['ends_at'], message: 'An interview can last at most 12 hours.' });
}
const interviewMode = z.enum(INTERVIEW_MODES, { error: 'Choose how the interview will be held' });
const panelistIds = z.array(id).min(1, 'Choose at least one panel member').max(10, 'Choose at most 10 panel members');

/** Scheduling a new interview for a candidate. */
export const interviewCreateSchema = z.object({
  candidate_id: id,
  scheduled_at: scheduledAt,
  ends_at: endsAt,
  mode: interviewMode,
  location: optionalText(255),
  panelist_ids: panelistIds,
}).superRefine(checkLength);
export type InterviewCreateInput = z.infer<typeof interviewCreateSchema>;

/**
 * HR rescheduling an interview: the schedule, the panel and whether it is still on or cancelled. The rating, the feedback and "completed" belong to the
 * interviewers (`interviewFeedbackSchema`): HR only reads them.
 */
export const interviewUpdateSchema = z.object({
  scheduled_at: scheduledAt,
  ends_at: endsAt,
  mode: interviewMode,
  location: optionalText(255),
  panelist_ids: panelistIds,
  status: z.enum(INTERVIEW_STATUSES, { error: 'Choose a status' }),
}).superRefine(checkLength);
export type InterviewUpdateInput = z.infer<typeof interviewUpdateSchema>;

/** A panelist giving feedback on their own interview: nothing about the schedule or the panel can be changed this way. */
export const interviewFeedbackSchema = z.object({
  status: z.enum(['scheduled', 'completed'], { error: 'Choose a status' }),
  rating: z.coerce.number().int('Choose a rating').min(1, 'Choose a rating').max(5, 'Choose a rating').nullish().transform((value) => value ?? null),
  feedback: optionalText(2000),
}).superRefine((value, context) => {
  if (value.status === 'completed' && !value.rating) context.addIssue({ code: 'custom', path: ['rating'], message: 'Rate the interview before marking it completed' });
});
export type InterviewFeedbackInput = z.infer<typeof interviewFeedbackSchema>;

/** Who is busy when: the chosen time and panel (a comma list of employee ids), optionally the candidate and the interview being rescheduled (left out of the check). */
export const interviewAvailabilityQuerySchema = z.object({
  scheduled_at: scheduledAt,
  ends_at: endsAt,
  panelist_ids: z.string().default('').transform((text) => text.split(',').map((part) => Number(part)).filter((value) => Number.isInteger(value) && value > 0)),
  candidate_id: optionalId,
  exclude_id: optionalId,
});
export type InterviewAvailabilityQuery = z.infer<typeof interviewAvailabilityQuerySchema>;
