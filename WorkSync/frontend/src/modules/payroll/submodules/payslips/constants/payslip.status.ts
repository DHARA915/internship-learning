import type { BadgeTone } from '@/components/ui/badge';
import type { QuickFilter } from '@/components/common/QuickFilters';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import type { PayslipStatus } from '../types/payslip.types';

/** Draft waits for a check (amber), Confirmed is checked and approved (blue), Paid is done (green). */
export const PAYSLIP_STATUS: Record<PayslipStatus, { label: string; tone: BadgeTone; dot: string; edge: string }> = {
  draft: { label: 'Draft', tone: STATE_TONE.pending, dot: STATE_LOOK.pending.dot, edge: STATE_LOOK.pending.edge },
  confirmed: { label: 'Confirmed', tone: STATE_TONE.overtime, dot: STATE_LOOK.overtime.dot, edge: STATE_LOOK.overtime.edge },
  paid: { label: 'Paid', tone: STATE_TONE.confirmed, dot: STATE_LOOK.confirmed.dot, edge: STATE_LOOK.confirmed.edge },
};
export const PAYSLIP_STATUS_ORDER: PayslipStatus[] = ['draft', 'confirmed', 'paid'];
export const PAYSLIP_STATUS_CHIPS: QuickFilter[] = PAYSLIP_STATUS_ORDER.map((status) => ({ key: 'status', value: status, label: PAYSLIP_STATUS[status].label, dot: PAYSLIP_STATUS[status].dot }));
