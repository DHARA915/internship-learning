import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { EmploymentType, OpenJobStatus } from '../types/openJob.types';

/** A job's status and the colour it always has: Draft amber (not yet live), Open green, Closed grey. */
export const OPEN_JOB_STATUS: Record<OpenJobStatus, { label: string; state: StateName }> = {
  draft: { label: 'Draft', state: 'pending' },
  open: { label: 'Open', state: 'confirmed' },
  closed: { label: 'Closed', state: 'none' },
};

export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  full_time: 'Full-Time', part_time: 'Part-Time', contract: 'Contract', intern: 'Intern',
};
export const EMPLOYMENT_TYPE_OPTIONS = (Object.keys(EMPLOYMENT_TYPE_LABEL) as EmploymentType[]).map((type) => ({ value: type, label: EMPLOYMENT_TYPE_LABEL[type] }));

export const OPEN_JOB_STATUS_OPTIONS = (Object.keys(OPEN_JOB_STATUS) as OpenJobStatus[]).map((status) => ({ value: status, label: OPEN_JOB_STATUS[status].label }));

/** The chips above the Open Jobs list: Draft, Open, Closed. Chips and the Filter drawer share the same values. */
export const OPEN_JOB_QUICK_FILTERS: QuickFilter[] = (Object.keys(OPEN_JOB_STATUS) as OpenJobStatus[]).map((status) => ({
  key: 'status', value: status, label: OPEN_JOB_STATUS[status].label, dot: STATE_LOOK[OPEN_JOB_STATUS[status].state].dot, text: STATE_LOOK[OPEN_JOB_STATUS[status].state].text,
}));
