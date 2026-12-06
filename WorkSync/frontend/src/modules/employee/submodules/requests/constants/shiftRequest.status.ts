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

/** Status badge: label, colours and a hint. */
export interface StatusBadge { label: string; className: string; hint: string }
const BADGE = {
  pending: 'bg-warning-soft text-warning',
  accepted: 'border border-success bg-card text-success',
  approved: 'bg-success-soft text-success',
  rejected: 'bg-danger-soft text-destructive',
};

/**
 * Status column badge. A swap goes Pending (colleague hasn't answered) → Accepted (waiting for the manager) →
 * Approved or Rejected; Declined when the colleague said no. Other requests keep Horilla's Requested / Approved / Canceled.
 */
export function statusBadge(r: Pick<ShiftRequest, 'status' | 'reallocate' | 'partner_response'>): StatusBadge {
  if (!r.reallocate) {
    const label = STATUS_STYLE[r.status].label;
    if (r.status === 'approved') return { label, className: BADGE.approved, hint: 'Approved by the manager' };
    if (r.status === 'canceled') return { label, className: BADGE.rejected, hint: 'Rejected or canceled' };
    return { label, className: BADGE.pending, hint: 'Waiting for the manager' };
  }
  if (r.partner_response === 'not_available') return { label: 'Declined', className: BADGE.rejected, hint: 'The colleague declined the swap' };
  if (r.status === 'approved') return { label: 'Approved', className: BADGE.approved, hint: 'Approved by the manager: the shifts swap' };
  if (r.status === 'canceled') return { label: 'Rejected', className: BADGE.rejected, hint: 'Rejected: the shifts stay as they are' };
  if (r.partner_response === 'available') return { label: 'Accepted', className: BADGE.accepted, hint: 'The colleague accepted; waiting for the manager' };
  return { label: 'Pending', className: BADGE.pending, hint: 'Waiting for the colleague to accept or decline' };
}
