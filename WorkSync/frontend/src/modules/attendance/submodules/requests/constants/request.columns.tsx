import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { formatHoursMinutes } from '../../../shared/attendance.format';
import type { AttendanceRequest, RequestKind, RequestStatus, RequestTab } from '../types/request.types';

const nameWithBadge = (row: AttendanceRequest) => `${row.employee.name}${row.employee.badge_id ? ` (${row.employee.badge_id})` : ''}`;

export const REQUEST_PRIMARY_COLUMN: DataTableColumn<AttendanceRequest> = {
  key: 'employee', header: 'Employee', width: 220, text: nameWithBadge,
  cell: (row) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} />
      <span className="truncate">{nameWithBadge(row)}</span>
    </span>
  ),
};

export const STATUS_STYLE: Record<RequestStatus, { label: string; dot: string; edge: string; tone: 'warning' | 'success' | 'danger' }> = {
  // The project's request colours (Work Type, Shift ...): waiting = amber, approved = green, rejected = red.
  requested: { label: 'Pending', dot: 'bg-warning', edge: 'border-l-warning', tone: 'warning' },
  approved: { label: 'Approved', dot: 'bg-online', edge: 'border-l-online', tone: 'success' },
  rejected: { label: 'Rejected', dot: 'bg-destructive', edge: 'border-l-destructive', tone: 'danger' },
};
export const STATUS_ORDER: RequestStatus[] = ['requested', 'approved', 'rejected'];

/** What each kind of request is called, everywhere. */
export const KIND_LABEL: Record<RequestKind, string> = { attendance: 'Time change', confirmation: 'Confirm day', overtime: 'Overtime' };

const decisionText = (row: AttendanceRequest) => (row.decided_by ? `${row.decided_by}${row.decision_reason ? `: ${row.decision_reason}` : ''}` : '-');
const statusColumn: DataTableColumn<AttendanceRequest> = {
  key: 'status', header: 'Status', width: 120, text: (row) => STATUS_STYLE[row.status].label,
  cell: (row) => <Badge tone={STATUS_STYLE[row.status].tone}>{STATUS_STYLE[row.status].label}</Badge>,
};
const dayColumns: DataTableColumn<AttendanceRequest>[] = [
  { key: 'shift', header: 'Shift', width: 140, text: (row) => row.shift ?? '-' },
  { key: 'worked_minutes', header: 'At Work', width: 90, text: (row) => (row.worked_minutes === null ? '-' : formatHoursMinutes(row.worked_minutes)) },
];

/** Attendance Requests tab: time changes (current → requested check-in / check-out) and confirmation requests (why the day is Pending). */
const ATTENDANCE_COLUMNS: DataTableColumn<AttendanceRequest>[] = [
  { key: 'kind', header: 'Type', width: 120, text: (row) => KIND_LABEL[row.kind] },
  { key: 'attendance_date', header: 'Date', width: 110 },
  { key: 'current', header: 'Now (In → Out)', width: 150, text: (row) => `${row.current_in ?? '-'} → ${row.current_out ?? '-'}` },
  { key: 'requested', header: 'Asked (In → Out)', width: 150, text: (row) => (row.kind === 'attendance' ? `${row.check_in_time ?? '-'} → ${row.check_out_time ?? '-'}` : 'Same as now') },
  { key: 'why', header: 'Why Pending', width: 240, text: (row) => (row.pending_reasons.length ? row.pending_reasons.map((reason) => reason.label).join('; ') : '-') },
  ...dayColumns,
  { key: 'description', header: 'Reason', width: 240 },
  statusColumn,
  { key: 'decision', header: 'Decision', width: 220, text: decisionText },
];

/** Overtime Requests tab: the hours asked for, against the overtime the day really has. */
const OVERTIME_COLUMNS: DataTableColumn<AttendanceRequest>[] = [
  { key: 'attendance_date', header: 'Date', width: 110 },
  { key: 'overtime_minutes', header: 'Overtime Asked', width: 150, text: (row) => formatHoursMinutes(row.overtime_minutes) },
  { key: 'day_overtime_minutes', header: 'Overtime Worked', width: 140, text: (row) => (row.day_overtime_minutes === null ? '-' : formatHoursMinutes(row.day_overtime_minutes)) },
  ...dayColumns,
  { key: 'description', header: 'Description', width: 240 },
  statusColumn,
  { key: 'decision', header: 'Decision', width: 220, text: decisionText },
];

export const requestColumns = (tab: RequestTab): DataTableColumn<AttendanceRequest>[] => (tab === 'overtime' ? OVERTIME_COLUMNS : ATTENDANCE_COLUMNS);
