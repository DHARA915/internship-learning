import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { ClaimStatus } from '../types/expenseClaim.types';

export const CLAIM_STATUS: Record<ClaimStatus, { label: string; state: StateName }> = {
  pending: { label: 'Pending', state: 'pending' },
  approved: { label: 'Approved', state: 'confirmed' },
  rejected: { label: 'Rejected', state: 'rejected' },
  canceled: { label: 'Cancelled', state: 'none' },
  paid: { label: 'Paid', state: 'working' },
};
export const CLAIM_CHIPS: QuickFilter[] = (Object.keys(CLAIM_STATUS) as ClaimStatus[]).map((status) => ({
  key: 'status', value: status, label: CLAIM_STATUS[status].label, dot: STATE_LOOK[CLAIM_STATUS[status].state].dot, text: STATE_LOOK[CLAIM_STATUS[status].state].text,
}));