import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { InterviewStatus } from '../types/interview.types';

/** An interview's status and the colour it always has: Scheduled amber (pending), Completed green, Cancelled red. */
export const INTERVIEW_STATUS: Record<InterviewStatus, { label: string; state: StateName }> = {
  scheduled: { label: 'Scheduled', state: 'pending' },
  completed: { label: 'Completed', state: 'confirmed' },
  cancelled: { label: 'Cancelled', state: 'rejected' },
};

export const INTERVIEW_STATUS_OPTIONS = (Object.keys(INTERVIEW_STATUS) as InterviewStatus[]).map((status) => ({ value: status, label: INTERVIEW_STATUS[status].label }));

/** The chips above the Interviews list. Chips and the Filter drawer share the same values. */
export const INTERVIEW_QUICK_FILTERS: QuickFilter[] = (Object.keys(INTERVIEW_STATUS) as InterviewStatus[]).map((status) => ({
  key: 'status', value: status, label: INTERVIEW_STATUS[status].label, dot: STATE_LOOK[INTERVIEW_STATUS[status].state].dot, text: STATE_LOOK[INTERVIEW_STATUS[status].state].text,
}));

export const INTERVIEW_MODE_OPTIONS = [
  { value: 'in_person', label: 'In Person' },
  { value: 'phone', label: 'Phone' },
  { value: 'video', label: 'Video' },
];

export const INTERVIEW_RATING_OPTIONS = [1, 2, 3, 4, 5].map((rating) => ({ value: String(rating), label: `${rating} — ${['Poor', 'Below Average', 'Average', 'Good', 'Excellent'][rating - 1]}` }));
