import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { RecruitmentStatus } from '../types/recruitment.types';

/** A recruitment's status and its colour: Open green, Closed grey. */
export const RECRUITMENT_STATUS: Record<RecruitmentStatus, { label: string; state: StateName }> = {
  open: { label: 'Open', state: 'confirmed' },
  closed: { label: 'Closed', state: 'none' },
};

export const RECRUITMENT_STATUS_OPTIONS = (Object.keys(RECRUITMENT_STATUS) as RecruitmentStatus[]).map((status) => ({ value: status, label: RECRUITMENT_STATUS[status].label }));

/** The chips above the Recruitments list: Open, Closed. */
export const RECRUITMENT_QUICK_FILTERS: QuickFilter[] = (Object.keys(RECRUITMENT_STATUS) as RecruitmentStatus[]).map((status) => ({
  key: 'status', value: status, label: RECRUITMENT_STATUS[status].label, dot: STATE_LOOK[RECRUITMENT_STATUS[status].state].dot, text: STATE_LOOK[RECRUITMENT_STATUS[status].state].text,
}));
