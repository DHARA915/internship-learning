import type { Option } from '@/components/common/form-field/fields/Types';
import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { RequestStatus, ReturnCondition } from '../types/requestAllocation.types';

/** What an employee's request is called to them (Requested / Confirmed / Rejected) and its colour: the shared state colours. */
export const MY_ASSET_STATUS: Record<RequestStatus, { label: string; state: StateName }> = {
  requested: { label: 'Requested', state: 'pending' },
  approved: { label: 'Confirmed', state: 'confirmed' },
  rejected: { label: 'Rejected', state: 'rejected' },
};
/** What a return is called to HR (Pending / Approved / Rejected). */
export const RETURN_STATUS: Record<RequestStatus, { label: string; state: StateName }> = {
  requested: { label: 'Pending', state: 'pending' },
  approved: { label: 'Approved', state: 'confirmed' },
  rejected: { label: 'Rejected', state: 'rejected' },
};
/** The same request in the approver's list: Pending until decided. */
export const REQUEST_STATUS: Record<RequestStatus, { label: string; state: StateName }> = {
  requested: { label: 'Pending', state: 'pending' },
  approved: { label: 'Confirmed', state: 'confirmed' },
  rejected: { label: 'Rejected', state: 'rejected' },
};

export const CONDITION_LABEL: Record<ReturnCondition, string> = { healthy: 'Healthy', minor: 'Minor Damage', major: 'Major Damage', lost: 'Lost' };
export const CONDITION_OPTIONS: Option[] = (Object.keys(CONDITION_LABEL) as ReturnCondition[]).map((value) => ({ value, label: CONDITION_LABEL[value] }));
/** What happens to the unit when the return is accepted (told to HR in the details window). */
export const CONDITION_OUTCOME: Record<ReturnCondition, string> = {
  healthy: 'The unit goes back in stock (Available).', minor: 'The unit goes back in stock (Available).',
  major: 'The unit is marked Damaged and leaves stock.', lost: 'The unit is marked Lost and leaves stock.',
};

const chips = (map: Record<RequestStatus, { label: string; state: StateName }>): QuickFilter[] => (Object.keys(map) as RequestStatus[]).map((status) => ({
  key: 'status', value: status, label: map[status].label, dot: STATE_LOOK[map[status].state].dot, text: STATE_LOOK[map[status].state].text,
}));
/** The value of the "Return" chip: it shares the `status` key with the status chips, so only one chip of My Assets is active at a time (the page turns it into the `return` filter). */
export const MY_ASSET_RETURN_CHIP = 'return';
export const MY_ASSET_CHIPS: QuickFilter[] = [
  ...chips(MY_ASSET_STATUS),
  { key: 'status', value: MY_ASSET_RETURN_CHIP, label: 'Return', dot: STATE_LOOK.leave.dot, text: STATE_LOOK.leave.text },
];
export const REQUEST_CHIPS = chips(REQUEST_STATUS);
export const RETURN_CHIPS = chips(RETURN_STATUS);

/** Photos (hand-over and return): the same limits as the server (backend config/uploads.ts). */
export const IMAGE_FILE_TYPES: Record<string, string> = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' };
export const IMAGE_FILE_ACCEPT = '.jpg,.jpeg,.png,.webp';
export const IMAGE_FILE_MAX_BYTES = 5 * 1024 * 1024;
