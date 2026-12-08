import type { StatusBadgeInfo } from '../components/requestColumns';
import type { WorkTypeRequest, WorkTypeRequestStatus } from '../types/workTypeRequest.types';

/** Horilla work type request colours and labels: Rejected red, Approved green, Requested amber (row edge and legend dot). */
export const WORK_TYPE_STATUS_STYLE: Record<WorkTypeRequestStatus, { label: string; edge: string; dot: string }> = {
  canceled: { label: 'Rejected', edge: 'border-l-destructive', dot: 'bg-destructive' },
  approved: { label: 'Approved', edge: 'border-l-online', dot: 'bg-online' },
  requested: { label: 'Requested', edge: 'border-l-warning', dot: 'bg-warning' },
};
/** Legend / quick-filter order (as in Horilla). */
export const WORK_TYPE_STATUS_ORDER: WorkTypeRequestStatus[] = ['canceled', 'approved', 'requested'];

/** Status badge: Requested (amber), Approved (green), Rejected (red), or Expired (grey) when nobody decided it in time. */
export function workTypeStatusBadge(workTypeRequest: Pick<WorkTypeRequest, 'status' | 'expired'>): StatusBadgeInfo {
  if (workTypeRequest.expired) return { label: 'Expired', tone: 'neutral', hint: 'Nobody decided it before its dates passed, so it was closed automatically' };
  const label = WORK_TYPE_STATUS_STYLE[workTypeRequest.status].label;
  if (workTypeRequest.status === 'approved') return { label, tone: 'success', hint: 'Approved by the manager' };
  if (workTypeRequest.status === 'canceled') return { label, tone: 'danger', hint: 'Rejected by the manager' };
  return { label, tone: 'warning', hint: 'Waiting for the manager' };
}
