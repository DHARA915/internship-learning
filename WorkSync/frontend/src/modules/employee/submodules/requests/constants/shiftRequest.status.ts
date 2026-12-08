import type { VariantProps } from 'class-variance-authority';
import type { badgeVariants } from '@/components/ui/badge';
import type { PartnerResponse, ShiftRequest, ShiftRequestStatus } from '../types/shiftRequest.types';

/** Horilla status colours: canceled red, approved yellow-green, requested orange (row edge and legend dot). */
export const STATUS_STYLE: Record<ShiftRequestStatus, { label: string; edge: string; dot: string }> = {
  canceled: { label: 'Canceled', edge: 'border-l-destructive', dot: 'bg-destructive' },
  approved: { label: 'Approved', edge: 'border-l-online', dot: 'bg-online' },
  requested: { label: 'Requested', edge: 'border-l-warning', dot: 'bg-warning' },
};
/** Legend / quick-filter order (as in Horilla). */
export const STATUS_ORDER: ShiftRequestStatus[] = ['canceled', 'approved', 'requested'];

export const PARTNER_RESPONSE: Record<PartnerResponse, { label: string; dot: string; text: string }> = {
  pending: { label: 'Waiting for response', dot: 'bg-warning', text: 'text-warning' },
  available: { label: 'Available', dot: 'bg-success', text: 'text-success' },
  not_available: { label: 'Not available', dot: 'bg-destructive', text: 'text-destructive' },
};

/** Status badge: label, shared Badge tone (plus extra classes) and a hint. */
export interface StatusBadge { label: string; tone: BadgeTone; className?: string; hint: string }
type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;
/** "Accepted" (waiting for the manager) is an outlined success badge. */
const OUTLINE = 'border border-success bg-card';

/**
 * Status column badge. A swap goes Pending (colleague hasn't answered) → Accepted (waiting for the manager) →
 * Approved or Rejected; Declined when the colleague said no. Other requests keep Horilla's Requested / Approved / Canceled.
 * A request nobody decided in time is Expired.
 */
export function statusBadge(row: Pick<ShiftRequest, 'status' | 'reallocate' | 'partner_response'> & { expired?: boolean }): StatusBadge {
  if (row.expired) return { label: 'Expired', tone: 'neutral', hint: 'Nobody decided it before its dates passed, so it was closed automatically' };
  if (!row.reallocate) {
    const label = STATUS_STYLE[row.status].label;
    if (row.status === 'approved') return { label, tone: 'success', hint: 'Approved by the manager' };
    if (row.status === 'canceled') return { label, tone: 'danger', hint: 'Rejected or canceled' };
    return { label, tone: 'warning', hint: 'Waiting for the manager' };
  }
  if (row.partner_response === 'not_available') return { label: 'Declined', tone: 'danger', hint: 'The colleague declined the swap' };
  if (row.status === 'approved') return { label: 'Approved', tone: 'success', hint: 'Approved by the manager: the shifts swap' };
  if (row.status === 'canceled') return { label: 'Rejected', tone: 'danger', hint: 'Rejected: the shifts stay as they are' };
  if (row.partner_response === 'available') return { label: 'Accepted', tone: 'success', className: OUTLINE, hint: 'The colleague accepted; waiting for the manager' };
  return { label: 'Pending', tone: 'warning', hint: 'Waiting for the colleague to accept or decline' };
}
