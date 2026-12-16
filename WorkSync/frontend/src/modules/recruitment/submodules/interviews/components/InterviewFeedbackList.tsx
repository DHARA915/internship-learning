import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/utils/date';
import { INTERVIEW_RATING_OPTIONS } from '../constants/interview.status';
import type { Interview } from '../types/interview.types';

const RATING_LABEL = Object.fromEntries(INTERVIEW_RATING_OPTIONS.map((option) => [option.value, option.label]));

/**
 * What each panel member wrote about the interview, in its details window. HR (company-wide) sees the whole panel, with "Not given yet" beside a member who has
 * not rated; a panel member sees only their own, since everyone writes independently.
 */
export function InterviewFeedbackList({ interview }: { interview: Interview }) {
  const everyone = interview.can.see_all_feedback;
  const entries = everyone
    ? interview.panelists.map((member) => ({ member, given: interview.feedbacks.find((entry) => entry.employee_id === member.employee_id) }))
    : interview.feedbacks.map((given) => ({ member: { employee_id: given.employee_id, employee_name: given.employee_name }, given }));
  return (
    <section className="mt-4" aria-label="Panel feedback">
      <h3 className="mb-2 text-sm font-semibold">{everyone ? `Panel Feedback (${interview.feedback_count} of ${interview.panelists.length} given)` : 'Your Feedback'}</h3>
      {entries.length === 0 ? <p className="text-sm text-text-soft">You have not given your feedback yet.</p> : (
        <ul className="space-y-2">
          {entries.map(({ member, given }) => (
            <li key={member.employee_id} className="rounded-lg border border-border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{member.employee_name}</span>
                {given?.rating ? <Badge tone="info">{RATING_LABEL[String(given.rating)] ?? `${given.rating} / 5`}</Badge> : <Badge tone="warning">Not given yet</Badge>}
              </div>
              {given && (
                <>
                  <p className={cn('mt-1 whitespace-pre-wrap', !given.feedback && 'text-text-soft')}>{given.feedback ?? 'No written feedback.'}</p>
                  <p className="mt-1 text-xs text-text-soft">{formatDateTime(given.updated_at)}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
