import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { useLeaveCalendarDay } from '@/hooks/queries/leave/useLeaveCalendar';
import { formatDate } from '@/utils/date';
import { leavePartLabel } from '../constants/leaveCalendar.format';
import type { LeaveCalendarParams } from '../types/leaveCalendar.types';

/** One day of the calendar: the holiday or weekly off, and the people on leave (approved, or still waiting for a decision). */
export function LeaveCalendarDayDialog({ date, params, onClose }: { date: string | null; params: Omit<LeaveCalendarParams, 'month'>; onClose: () => void }) {
  const { data, isPending, isError } = useLeaveCalendarDay(date, params);
  if (!date) return null;
  const entries = data?.entries ?? [];
  const closed = (data?.holidays.length ?? 0) > 0 || !!data?.weekly_off;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg" title={`Leave · ${formatDate(date)}`}>
        {isPending && <p className="text-sm text-text-soft">Loading…</p>}
        {isError && <p className="text-sm text-destructive">Could not load this day.</p>}
        {closed && (
          <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            {data?.holidays.map((holiday) => <Badge key={holiday} tone="pink">Holiday: {holiday}</Badge>)}
            {data?.weekly_off && <Badge>Weekly off</Badge>}
          </p>
        )}
        {data && entries.length === 0 && <p className="text-sm text-text-soft">Nobody is on leave on this day.</p>}
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li key={`${entry.employee.id}-${entry.leave.leave_type}`} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <Avatar size="xs" src={entry.employee.photo_url} alt={entry.employee.name} />
                <span className="font-medium">{entry.employee.name}</span>
                <span className="text-xs text-text-soft">{entry.employee.badge_id}</span>
              </span>
              <span className="flex items-center gap-2">
                <Badge tone={STATE_TONE[entry.leave.status === 'approved' ? 'leave' : 'pending']}>{entry.leave.leave_type}{leavePartLabel(entry.leave.part)}</Badge>
                {entry.leave.status === 'requested' && <span className="text-xs text-text-soft">Waiting for a decision</span>}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
