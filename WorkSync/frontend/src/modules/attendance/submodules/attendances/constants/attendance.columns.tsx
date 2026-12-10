import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { CREDIT_LABEL, CREDIT_TONE, formatHoursMinutes, shortTime } from '../../../shared/attendance.format';
import type { AttendanceDay, OvertimeStatus } from '../types/attendance.types';

const nameWithBadge = (row: AttendanceDay) => `${row.employee.name}${row.employee.badge_id ? ` (${row.employee.badge_id})` : ''}`;

/** Pinned first column: avatar + "Name (Badge ID)". */
export const ATTENDANCE_PRIMARY_COLUMN: DataTableColumn<AttendanceDay> = {
  key: 'employee', header: 'Employee', width: 220, text: nameWithBadge,
  cell: (row) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} />
      <span className="truncate">{nameWithBadge(row)}</span>
    </span>
  ),
};

export const OVERTIME_LABEL: Record<OvertimeStatus, string> = { none: 'None', pending: 'OT pending', approved: 'OT approved', rejected: 'OT rejected' };
const OVERTIME_TONE = { none: 'neutral', pending: 'warning', approved: 'success', rejected: 'danger' } as const;

const minutesOrDash = (minutes: number) => (minutes > 0 ? formatHoursMinutes(minutes) : '-');

/** Horilla "My Attendances" columns: Date, Check-In, Check-Out, Shift, At Work, then the day's flags and overtime. */
export const ATTENDANCE_COLUMNS: DataTableColumn<AttendanceDay>[] = [
  { key: 'attendance_date', header: 'Date', width: 110 },
  { key: 'check_in_time', header: 'Check-In', width: 100, text: (row) => shortTime(row.check_in_time) ?? '-' },
  { key: 'check_out_time', header: 'Check-Out', width: 100, text: (row) => (row.clock_status === 'working' ? 'Running' : (shortTime(row.check_out_time) ?? '-')) },
  { key: 'shift', header: 'Shift', width: 140, text: (row) => row.shift?.name ?? '-' },
  { key: 'worked_minutes', header: 'At Work', width: 90, text: (row) => formatHoursMinutes(row.worked_minutes) },
  { key: 'break_minutes', header: 'Break', width: 80, text: (row) => minutesOrDash(row.break_minutes) },
  { key: 'late_minutes', header: 'Late', width: 80, text: (row) => minutesOrDash(row.late_minutes), cell: (row) => <span className={cn(row.late_minutes > 0 && 'text-destructive')}>{minutesOrDash(row.late_minutes)}</span> },
  { key: 'early_out_minutes', header: 'Early Out', width: 100, text: (row) => minutesOrDash(row.early_out_minutes), cell: (row) => <span className={cn(row.early_out_minutes > 0 && 'text-destructive')}>{minutesOrDash(row.early_out_minutes)}</span> },
  { key: 'short_minutes', header: 'Short', width: 80, text: (row) => minutesOrDash(row.short_minutes) },
  {
    key: 'day_credit', header: 'Day Credit', width: 110, text: (row) => (row.day_credit ? CREDIT_LABEL[row.day_credit] : '-'),
    cell: (row) => (row.day_credit ? <Badge tone={CREDIT_TONE[row.day_credit]}>{CREDIT_LABEL[row.day_credit]}</Badge> : <span>-</span>),
  },
  {
    key: 'overtime', header: 'Overtime', width: 190,
    text: (row) => (row.ot_status === 'approved' ? `${formatHoursMinutes(row.approved_overtime_minutes)} ${OVERTIME_LABEL.approved}` : row.ot_status === 'none' ? minutesOrDash(row.overtime_minutes) : OVERTIME_LABEL[row.ot_status]),
    cell: (row) => (
      <span className="flex items-center gap-1.5">
        <span className="tabular-nums">{row.ot_status === 'approved' ? formatHoursMinutes(row.approved_overtime_minutes) : minutesOrDash(row.overtime_minutes)}</span>
        {row.ot_status !== 'none' && <Badge tone={OVERTIME_TONE[row.ot_status]}>{OVERTIME_LABEL[row.ot_status]}</Badge>}
      </span>
    ),
  },
  {
    key: 'status', header: 'Day Status', width: 250,
    text: (row) => (row.clock_status === 'working' ? 'Working' : row.is_validated ? 'Confirmed' : row.open_request ? 'Request waiting' : 'Pending'),
    cell: (row) => {
      if (row.clock_status === 'working') return <Badge tone="neutral" className="bg-blue-50 text-blue-700">Working</Badge>;
      if (row.is_validated) return <Badge tone="success">Confirmed</Badge>;
      // Once a request has been made, that is all there is to say: it is waiting for a decision (hover for why the day was Pending).
      const why = row.pending_reasons.map((reason) => reason.label).join('\n');
      return row.open_request
        ? <Badge tone="warning" title={`${row.open_request.kind === 'confirmation' ? 'A confirmation request' : 'A time change request'} is waiting for a decision${why ? `\n${why}` : ''}`}>Request waiting</Badge>
        : <Badge tone="warning" title={why}>Pending</Badge>;
    },
  },
];

/**
 * Colours of a day's state, the same everywhere in the project: green = Confirmed / Approved, amber = Pending (waiting for a decision),
 * red = Rejected / Late, blue = still working. Left edge of a row.
 */
export const attendanceAccent = (row: AttendanceDay) => (row.clock_status === 'working' ? 'border-l-blue-500' : row.is_validated ? 'border-l-online' : 'border-l-warning');

/** The quick filters above the list (Horilla's legend): clicking one filters, again clears. */
export const ATTENDANCE_QUICK_FILTERS = [
  { key: 'is_validated', value: 'true', label: 'Confirmed', dot: 'bg-online' },
  { key: 'is_validated', value: 'false', label: 'Pending', dot: 'bg-warning' },
  { key: 'flag', value: 'late', label: 'Late', dot: 'bg-destructive' },
  { key: 'flag', value: 'early_out', label: 'Early Out', dot: 'bg-pink-500' },
  { key: 'flag', value: 'short', label: 'Short Hours', dot: 'bg-purple-400' },
  { key: 'ot_status', value: 'pending', label: 'OT Pending', dot: 'bg-warning' },
] as const;
