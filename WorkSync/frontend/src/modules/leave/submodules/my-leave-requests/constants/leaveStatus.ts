import type { Option } from '@/components/common/form-field/fields/Types';
import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { Breakdown, LeaveRequestStatus } from '../types/leaveRequest.types';

/**
 * A request's status and the colour it always has (the same colours as Attendance): Requested is amber (waiting for a decision), Approved green,
 * Rejected red, Cancelled grey.
 */
export const LEAVE_STATUS: Record<LeaveRequestStatus, { label: string; state: StateName }> = {
  requested: { label: 'Requested', state: 'pending' },
  approved: { label: 'Approved', state: 'confirmed' },
  rejected: { label: 'Rejected', state: 'rejected' },
  cancelled: { label: 'Cancelled', state: 'none' },
};

/** The status chips above a request list: one per status, in its colour. */
export const LEAVE_STATUS_CHIPS: QuickFilter[] = (Object.keys(LEAVE_STATUS) as LeaveRequestStatus[]).map((status) => ({
  key: 'status', value: status, label: LEAVE_STATUS[status].label, dot: STATE_LOOK[LEAVE_STATUS[status].state].dot, text: STATE_LOOK[LEAVE_STATUS[status].state].text,
}));

export const BREAKDOWN_OPTIONS: Option[] = [{ label: 'Full Day', value: 'full' }, { label: 'First Half', value: 'first_half' }, { label: 'Second Half', value: 'second_half' }];
export const BREAKDOWN_LABEL: Record<Breakdown, string> = { full: 'Full Day', first_half: 'First Half', second_half: 'Second Half' };
