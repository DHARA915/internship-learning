import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { CREDIT_LABEL, CREDIT_TONE, formatHoursMinutes, shortTime } from '../../../shared/attendance.format';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { leaveMarkLabel } from '../../../shared/leaveMark';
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
/** Overtime: Pending amber, Approved blue (the overtime colour everywhere), Rejected red. */
const OVERTIME_STATE = { none: 'none', pending: 'pending', approved: 'overtime', rejected: 'rejected' } as const;

const minutesOrDash = (minutes: number) => (minutes > 0 ? formatHoursMinutes(minutes) : '-');

/** Horilla "My Attendances" columns: Date, Check-In, Check-Out, Shift, At Work, then the day's flags and overtime. */
export const ATTENDANCE_COLUMNS: DataTableColumn<AttendanceDay>[] = [
  { key: 'attendance_date', header: 'Date', width: 110 },
  { key: 'check_in_time', header: 'Check-In', width: 100, text: (row) => shortTime(row.check_in_time) ?? '-' },
  { key: 'check_out_time', header: 'Check-Out', width: 100, text: (row) => (row.clock_status === 'working' ? 'Running' : (shortTime(row.check_out_time) ?? '-')) },
  { key: 'shift', header: 'Shift', width: 140, text: (row) => row.shift?.name ?? '-' },
  { key: 'leave', header: 'Leave', width: 170, text: (row) => (row.leave ? leaveMarkLabel(row.leave) : '-'), cell: (row) => (row.leave ? <Badge tone={STATE_TONE.leave}>{leaveMarkLabel(row.leave)}</Badge> : <span>-</span>) },
  { key: 'worked_minutes', header: 'At Work', width: 90, text: (row) => formatHoursMinutes(row.worked_minutes) },
  { key: 'break_minutes', header: 'Break', width: 80, text: (row) => minutesOrDash(row.break_minutes) },
  { key: 'late_minutes', header: 'Late', width: 80, text: (row) => minutesOrDash(row.late_minutes), cell: (row) => <span className={cn(row.late_minutes > 0 && 'text-destructive')}>{minutesOrDash(row.late_minutes)}</span> },
  { key: 'early_out_minutes', header: 'Early Out', width: 100, text: (row) => minutesOrDash(row.early_out_minutes), cell: (row) => <span className={cn(row.early_out_minutes > 0 && 'text-pink-600 dark:text-pink-400')}>{minutesOrDash(row.early_out_minutes)}</span> },
  { key: 'short_minutes', header: 'Short', width: 80, text: (row) => minutesOrDash(row.short_minutes), cell: (row) => <span className={cn(row.short_minutes > 0 && 'text-slate-600 dark:text-slate-400')}>{minutesOrDash(row.short_minutes)}</span> },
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
        {row.ot_status !== 'none' && <Badge tone={STATE_TONE[OVERTIME_STATE[row.ot_status]]}>{OVERTIME_LABEL[row.ot_status]}</Badge>}
      </span>
    ),
  },
  {
    key: 'status', header: 'Day Status', width: 250,
    text: (row) => (row.clock_status === 'working' ? 'Working' : row.is_validated ? 'Confirmed' : row.open_request ? 'Request waiting' : 'Pending'),
    cell: (row) => {
      if (row.clock_status === 'working') return <Badge tone={STATE_TONE.working}>Working</Badge>;
      if (row.is_validated) return <Badge tone={STATE_TONE.confirmed}>Confirmed</Badge>;
      // Once a request has been made, that is all there is to say: it is waiting for a decision (hover for why the day was Pending).
      const why = row.pending_reasons.map((reason) => reason.label).join('\n');
      return row.open_request
        ? <Badge tone={STATE_TONE.waiting} title={`${row.open_request.kind === 'confirmation' ? 'A confirmation request' : 'A time change request'} is waiting for a decision${why ? `\n${why}` : ''}`}>Request waiting</Badge>
        : <Badge tone={STATE_TONE.pending} title={why}>Pending</Badge>;
    },
  },
];

/** Left edge of a row: the colour of the day's state (see stateColors). */
export const attendanceAccent = (row: AttendanceDay) => STATE_LOOK[row.clock_status === 'working' ? 'working' : row.is_validated ? 'confirmed' : row.open_request ? 'waiting' : 'pending'].edge;

/** The quick filters above the list (Horilla's legend): clicking one filters, again clears. */
export const ATTENDANCE_QUICK_FILTERS = [
  { key: 'is_validated', value: 'true', label: 'Confirmed', dot: STATE_LOOK.confirmed.dot },
  { key: 'is_validated', value: 'false', label: 'Pending', dot: STATE_LOOK.pending.dot },
  { key: 'flag', value: 'late', label: 'Late', dot: 'bg-destructive' },
  { key: 'flag', value: 'early_out', label: 'Early Out', dot: 'bg-pink-500' },
  { key: 'flag', value: 'short', label: 'Short Hours', dot: 'bg-slate-500' },
  { key: 'ot_status', value: 'pending', label: 'OT Pending', dot: STATE_LOOK.pending.dot },
  { key: 'waiting', value: 'true', label: 'Request Waiting', dot: STATE_LOOK.waiting.dot, state: 'waiting' },
  { key: 'ot_status', value: 'approved', label: 'OT Approved', dot: STATE_LOOK.overtime.dot, state: 'overtime' },
] as const;
