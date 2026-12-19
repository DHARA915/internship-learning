import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { MilestoneStatus } from '../types/milestone.types';

/** A milestone's status and its colour: Pending amber, Achieved green, Missed red. */
export const MILESTONE_STATUS: Record<MilestoneStatus, { label: string; state: StateName }> = {
  pending: { label: 'Pending', state: 'pending' },
  achieved: { label: 'Achieved', state: 'confirmed' },
  missed: { label: 'Missed', state: 'rejected' },
};

export const MILESTONE_STATUS_OPTIONS = (Object.keys(MILESTONE_STATUS) as MilestoneStatus[]).map((status) => ({ value: status, label: MILESTONE_STATUS[status].label }));

/** The chips above the Milestones list: Pending, Achieved, Missed. */
export const MILESTONE_QUICK_FILTERS: QuickFilter[] = (Object.keys(MILESTONE_STATUS) as MilestoneStatus[]).map((status) => ({
  key: 'status', value: status, label: MILESTONE_STATUS[status].label, dot: STATE_LOOK[MILESTONE_STATUS[status].state].dot, text: STATE_LOOK[MILESTONE_STATUS[status].state].text,
}));
