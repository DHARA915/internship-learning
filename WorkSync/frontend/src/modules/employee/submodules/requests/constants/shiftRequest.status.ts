import type { PartnerResponse, ShiftRequestStatus } from '../types/shiftRequest.types';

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
