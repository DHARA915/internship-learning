import { formatDate } from '@/utils/date';
import { formatDays } from '../../../shared/leave.format';
import type { DashboardLeave } from '../types/dashboard.types';

/** Rows of a dashboard list card: who, which leave, when. `showName` is off for my own leave. */
export function LeaveList({ leaves, showName }: { leaves: DashboardLeave[]; showName: boolean }) {
  return (
    <ul className="divide-y divide-border px-5 pb-3 text-sm">
      {leaves.map((leave) => (
        <li key={`${leave.badge_id}-${leave.start_date}-${leave.leave_type}`} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{showName ? leave.employee_name : leave.leave_type}</span>
            <span className="block truncate text-xs text-text-soft">{showName ? `${leave.leave_type} · ` : ''}{leave.start_date === leave.end_date ? formatDate(leave.start_date) : `${formatDate(leave.start_date)} – ${formatDate(leave.end_date)}`}</span>
          </span>
          <span className="shrink-0 tabular-nums text-text-soft">{formatDays(leave.days)}</span>
        </li>
      ))}
    </ul>
  );
}
