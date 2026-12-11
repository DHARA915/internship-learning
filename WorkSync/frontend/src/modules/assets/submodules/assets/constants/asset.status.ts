import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { AssetItemStatus, AssetStatus } from '../types/asset.types';

/** An asset's status and the colour it always has (the shared state colours): Available green, Not Available grey. Worked out from its items by the server. */
export const ASSET_STATUS: Record<AssetStatus, { label: string; state: StateName }> = {
  available: { label: 'Available', state: 'confirmed' },
  not_available: { label: 'Not Available', state: 'none' },
};

/** One unit's status: Available green, Allocated teal (with an employee), Damaged amber, Lost red. */
export const ITEM_STATUS: Record<AssetItemStatus, { label: string; state: StateName }> = {
  available: { label: 'Available', state: 'confirmed' },
  allocated: { label: 'Allocated', state: 'working' },
  damaged: { label: 'Damaged', state: 'pending' },
  lost: { label: 'Lost', state: 'rejected' },
};

/** The chips above the Assets list: Available, Not Available and Expired (warranty over). Chips and the Filter drawer share the same values. */
export const ASSET_QUICK_FILTERS: QuickFilter[] = [
  { key: 'status', value: 'available', label: 'Available', dot: STATE_LOOK.confirmed.dot, text: STATE_LOOK.confirmed.text },
  { key: 'status', value: 'not_available', label: 'Not Available', dot: STATE_LOOK.none.dot, text: STATE_LOOK.none.text },
  { key: 'warranty', value: 'expired', label: 'Expired', dot: STATE_LOOK.rejected.dot, text: STATE_LOOK.rejected.text },
];
