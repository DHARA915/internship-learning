import { z } from 'zod';
import { INTERVIEW_STATUSES } from '../types/interview.types';

const nowLocal = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

/**
 * Scheduling / rescheduling an interview. Date and time are kept as two fields (as elsewhere, e.g. attendance sessions) and joined into `scheduled_at` on
 * submit. A newly chosen time can never be in the past; a time already on the interview (`originalScheduledAt`) is left alone until someone picks a different one.
 */
export const interviewSchema = (originalScheduledAt: string | null = null) => z.object({
  candidate_id: z.string().min(1, 'Choose a candidate'),
  scheduled_date: z.string().min(1, 'Choose a date'),
  scheduled_time: z.string().min(1, 'Choose a start time'),
  ends_time: z.string().min(1, 'Choose an end time'),
  mode: z.string().min(1, 'Choose how the interview will be held'),
  location: z.string().trim().max(255, 'Use at most 255 characters'),
  panelist_ids: z.array(z.string()).min(1, 'Choose at least one panel member'),
  status: z.enum(INTERVIEW_STATUSES),
}).superRefine((value, context) => {
  if (value.scheduled_time && value.ends_time && value.ends_time <= value.scheduled_time) {
    context.addIssue({ code: 'custom', path: ['ends_time'], message: 'The interview must end after it starts.' });
  }
  if (value.scheduled_date && value.scheduled_time) {
    const chosen = `${value.scheduled_date}T${value.scheduled_time}`;
    if (chosen !== originalScheduledAt && chosen < nowLocal()) {
      context.addIssue({ code: 'custom', path: ['scheduled_time'], message: 'Choose a date and time that has not already passed.' });
    }
  }
});
export type InterviewValues = z.infer<ReturnType<typeof interviewSchema>>;

/** A panelist's own feedback: outcome only. */
export const interviewFeedbackSchema = z.object({
  status: z.enum(['scheduled', 'completed']),
  rating: z.string(),
  feedback: z.string().trim().max(2000, 'Use at most 2000 characters'),
}).superRefine((value, context) => {
  if (value.status === 'completed' && !value.rating) context.addIssue({ code: 'custom', path: ['rating'], message: 'Rate the interview before marking it completed' });
});
export type InterviewFeedbackValues = z.infer<typeof interviewFeedbackSchema>;
