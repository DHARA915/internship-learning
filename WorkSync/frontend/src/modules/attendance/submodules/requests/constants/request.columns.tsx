import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { formatHoursMinutes } from '../../../shared/attendance.format';
import type { AttendanceRequest, RequestKind, RequestStatus } from '../types/request.types';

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
  requested: { label: 'Requested', dot: 'bg-amber-400', edge: 'border-l-amber-400', tone: 'warning' },
  approved: { label: 'Approved', dot: 'bg-success', edge: 'border-l-success', tone: 'success' },
  rejected: { label: 'Rejected', dot: 'bg-destructive', edge: 'border-l-destructive', tone: 'danger' },
};
export const STATUS_ORDER: RequestStatus[] = ['requested', 'approved', 'rejected'];

const COMMON_START: DataTableColumn<AttendanceRequest>[] = [{ key: 'attendance_date', header: 'Date', width: 110 }];
const COMMON_END: DataTableColumn<AttendanceRequest>[] = [
  { key: 'shift', header: 'Shift', width: 140, text: (row) => row.shift ?? '-' },
  { key: 'worked_minutes', header: 'At Work', width: 90, text: (row) => (row.worked_minutes === null ? '-' : formatHoursMinutes(row.worked_minutes)) },
  { key: 'description', header: 'Description', width: 220 },
  {
    key: 'status', header: 'Status', width: 120, text: (row) => STATUS_STYLE[row.status].label,
    cell: (row) => <Badge tone={STATUS_STYLE[row.status].tone}>{STATUS_STYLE[row.status].label}</Badge>,
  },
  { key: 'decision', header: 'Decision', width: 220, text: (row) => (row.decided_by ? `${row.decided_by}${row.decision_reason ? `: ${row.decision_reason}` : ''}` : '-') },
];

/** Horilla "Attendance Requests" columns: a correction shows the check-in / check-out asked for, an overtime request the hours asked for and the day's overtime. */
export const requestColumns = (kind: RequestKind): DataTableColumn<AttendanceRequest>[] => [
  ...COMMON_START,
  ...(kind === 'attendance'
    ? [{ key: 'check_in_time', header: 'Check-In', width: 100, text: (row: AttendanceRequest) => row.check_in_time ?? '-' },
      { key: 'check_out_time', header: 'Check-Out', width: 100, text: (row: AttendanceRequest) => row.check_out_time ?? '-' }]
    : [{ key: 'overtime_minutes', header: 'Requested Overtime', width: 150, text: (row: AttendanceRequest) => formatHoursMinutes(row.overtime_minutes) },
      { key: 'day_overtime_minutes', header: 'Overtime Worked', width: 140, text: (row: AttendanceRequest) => (row.day_overtime_minutes === null ? '-' : formatHoursMinutes(row.day_overtime_minutes)) }]),
  ...COMMON_END,
];
