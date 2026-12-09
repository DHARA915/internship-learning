import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/cn';
import { formatClock as formatDuration } from '@/utils/duration';
import type { ActivityRow } from '../types/clock.types';

const nameWithBadge = (row: ActivityRow) => `${row.employee.name}${row.employee.badge_id ? ` (${row.employee.badge_id})` : ''}`;

/** Pinned first column: avatar + "Name (Badge ID)". */
export const ACTIVITY_PRIMARY_COLUMN: DataTableColumn<ActivityRow> = {
  key: 'employee', header: 'Employee', width: 220, text: nameWithBadge,
  cell: (row) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} />
      <span className="truncate">{nameWithBadge(row)}</span>
    </span>
  ),
};

/** Horilla "Check-in / Check-out Log": one row per session. A running session has no check-out yet and its length counts up. */
export const ACTIVITY_COLUMNS: DataTableColumn<ActivityRow>[] = [
  { key: 'attendance_date', header: 'Attendance Date', width: 140 },
  { key: 'check_in_date', header: 'In Date', width: 110 },
  { key: 'check_in_time', header: 'Check In', width: 110 },
  { key: 'check_out_time', header: 'Check Out', width: 110, text: (row) => row.check_out_time ?? 'Running' },
  { key: 'check_out_date', header: 'Out Date', width: 110, text: (row) => row.check_out_date ?? '-' },
  {
    key: 'duration', header: 'Duration (HH:MM:SS)', width: 160, text: (row) => formatDuration(row.duration_seconds),
    cell: (row) => <span className={cn('tabular-nums', row.is_open && 'font-semibold text-success')}>{formatDuration(row.duration_seconds)}</span>,
  },
];
