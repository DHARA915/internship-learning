import type { ReactNode } from 'react';
import { Check, CircleX, SquarePen, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import type { DetailAction, DetailFact, RecordDetailDialogProps } from '@/components/common/RecordDetailDialog';
import { formatHoursMinutes } from '../../../shared/attendance.format';
import type { AttendanceRequest } from '../types/request.types';
import { KIND_LABEL, statusLook } from './request.columns';

const APPROVE_LABEL = { attendance: 'Approve Time Change', confirmation: 'Approve & Confirm Day', overtime: 'Approve Overtime' } as const;
/** The facts that take both columns. */
const WIDE = new Set(['Reason', 'Why the Day is Pending', 'Decided by']);

export interface AttendanceRequestHandlers {
  onApprove: (row: AttendanceRequest) => void;
  onReject: (row: AttendanceRequest) => void;
  /** Left out where the window is only for deciding (opened from a day's row). */
  onEdit?: (row: AttendanceRequest) => void;
  onDelete?: (row: AttendanceRequest) => void;
}

/**
 * What the details window of one attendance request is made of, for the common `RecordDetailDialog`: the employee, the facts, and the buttons. Approve /
 * Reject only appear for someone who may decide this request (the server's `can`); the employee who made it sees Edit / Delete while it is still waiting.
 * Each Approve button says what it approves.
 */
export function attendanceRequestDetail(row: AttendanceRequest, handlers: AttendanceRequestHandlers): Pick<RecordDetailDialogProps, 'title' | 'layout' | 'actionsLayout' | 'heading' | 'facts' | 'actions'> {
  const entries: [string, ReactNode][] = [
    ['Type', KIND_LABEL[row.kind]], ['Day', row.attendance_date], ['Shift', row.shift ?? '-'],
    ['At Work', row.worked_minutes === null ? '-' : formatHoursMinutes(row.worked_minutes)],
    ...(row.kind === 'overtime'
      ? [['Overtime Asked', formatHoursMinutes(row.overtime_minutes)], ['Overtime on the Day', row.day_overtime_minutes === null ? '-' : formatHoursMinutes(row.day_overtime_minutes)]] as [string, ReactNode][]
      : [['Now (In → Out)', `${row.current_in ?? '-'} → ${row.current_out ?? '-'}`], ['Asked (In → Out)', row.kind === 'attendance' ? `${row.check_in_time ?? '-'} → ${row.check_out_time ?? '-'}` : 'Same as now']] as [string, ReactNode][]),
    ...(row.kind === 'confirmation' && row.pending_reasons.length ? [['Why the Day is Pending', <ul key="why" className="list-disc pl-4">{row.pending_reasons.map((reason) => <li key={reason.code}>{reason.label}</li>)}</ul>] as [string, ReactNode]] : []),
    ['Reason', row.description],
    ['Status', <Badge key="status" tone={STATE_TONE[statusLook(row.status, row.kind).state]}>{statusLook(row.status, row.kind).label}</Badge>],
    ...(row.decided_by ? [['Decided by', `${row.decided_by}${row.decision_reason ? `: ${row.decision_reason}` : ''}`] as [string, ReactNode]] : []),
  ];
  const facts: DetailFact[] = entries.map(([label, value]) => ({ label, value, wide: WIDE.has(label) }));
  const anyButton = row.can.approve || row.can.reject || (!!handlers.onEdit && row.can.edit) || (!!handlers.onDelete && row.can.delete);
  const actions: (DetailAction | false)[] = [
    row.can.approve && { label: APPROVE_LABEL[row.kind], icon: <Check className="size-3.5" />, tone: 'success', onClick: () => handlers.onApprove(row) },
    row.can.reject && { label: 'Reject', icon: <CircleX className="size-3.5" />, variant: 'destructive', onClick: () => handlers.onReject(row) },
    !!handlers.onEdit && row.can.edit && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => handlers.onEdit?.(row) },
    !!handlers.onDelete && row.can.delete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => handlers.onDelete?.(row) },
  ];
  return {
    title: 'Details', layout: 'compact', actionsLayout: 'grid', facts, actions: anyButton ? actions : undefined,
    heading: { look: 'person', avatar: { src: row.employee.photo_url, name: row.employee.name, size: 'lg' }, title: <>{row.employee.name}{row.employee.badge_id ? ` (${row.employee.badge_id})` : ''}</>, subtitle: <>{KIND_LABEL[row.kind]} request · {row.attendance_date}</> },
  };
}
