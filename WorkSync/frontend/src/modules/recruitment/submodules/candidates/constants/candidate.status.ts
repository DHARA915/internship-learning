import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { CandidateStatus } from '../types/candidate.types';

/** A candidate's status and the colour it always has: Applied amber (waiting), In Progress teal, Hired green, Rejected red, Withdrawn grey. */
export const CANDIDATE_STATUS: Record<CandidateStatus, { label: string; state: StateName }> = {
  applied: { label: 'Applied', state: 'pending' },
  in_progress: { label: 'In Progress', state: 'working' },
  hired: { label: 'Hired', state: 'confirmed' },
  rejected: { label: 'Rejected', state: 'rejected' },
  withdrawn: { label: 'Withdrawn', state: 'none' },
};

export const CANDIDATE_STATUS_OPTIONS = (Object.keys(CANDIDATE_STATUS) as CandidateStatus[]).map((status) => ({ value: status, label: CANDIDATE_STATUS[status].label }));

/** The chips above the Candidates list: Applied, In Progress, Hired, Rejected, Withdrawn. Chips and the Filter drawer share the same values. */
export const CANDIDATE_QUICK_FILTERS: QuickFilter[] = (Object.keys(CANDIDATE_STATUS) as CandidateStatus[]).map((status) => ({
  key: 'status', value: status, label: CANDIDATE_STATUS[status].label, dot: STATE_LOOK[CANDIDATE_STATUS[status].state].dot, text: STATE_LOOK[CANDIDATE_STATUS[status].state].text,
}));
