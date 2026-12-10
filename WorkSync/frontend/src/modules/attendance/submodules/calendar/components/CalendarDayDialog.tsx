import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAttendanceCalendarDay } from '@/hooks/queries/attendance/useAttendanceCalendar';
import { leaveMarkLabel } from '../../../shared/leaveMark';
import { CREDIT_LABEL, CREDIT_TONE, formatDurationText } from '../../../shared/attendance.format';
import type { CalendarParams } from '../types/calendar.types';
import { STATE_TONE } from '@/components/common/stateColors';

/** One day of the calendar: the people who worked it and were Confirmed, with their times. */
export function CalendarDayDialog({ date, params, onClose }: { date: string | null; params: Omit<CalendarParams, 'month'>; onClose: () => void }) {
  const { data, isPending, isError } = useAttendanceCalendarDay(date, params);
  if (!date) return null;
  const entries = data?.entries ?? [];
  const onLeave = data?.on_leave ?? [];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg" title={`Attendance · ${date}`}>
        {isPending && <p className="text-sm text-text-soft">Loading…</p>}
        {isError && <p className="text-sm text-destructive">Could not load this day.</p>}
        {data && entries.length === 0 && onLeave.length === 0 && <p className="text-sm text-text-soft">No Confirmed attendance on this day.</p>}
        {entries.length > 0 && <h3 className="mb-2 text-sm font-semibold">Confirmed attendance</h3>}
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li key={entry.employee.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <Avatar size="xs" src={entry.employee.photo_url} alt={entry.employee.name} />
                <span className="font-medium">{entry.employee.name}</span>
                <span className="text-xs text-text-soft">{entry.employee.badge_id}</span>
              </span>
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums text-text-soft">
                <span>{entry.shift ?? 'No shift'}</span>
                <span>{entry.check_in_time ?? '-'} → {entry.check_out_time ?? '-'}</span>
                <span>Worked {formatDurationText(entry.worked_minutes)}</span>
                {entry.day_credit && <Badge tone={CREDIT_TONE[entry.day_credit]}>{CREDIT_LABEL[entry.day_credit]}</Badge>}
                {entry.break_minutes > 0 && <span>Break {formatDurationText(entry.break_minutes)}</span>}
                {entry.late_minutes > 0 && <Badge tone="danger">Late {formatDurationText(entry.late_minutes)}</Badge>}
                {entry.early_out_minutes > 0 && <Badge tone="warning">Early out {formatDurationText(entry.early_out_minutes)}</Badge>}
                {entry.short_minutes > 0 && <Badge tone="warning">Short {formatDurationText(entry.short_minutes)}</Badge>}
                {entry.approved_overtime_minutes > 0 && <Badge tone={STATE_TONE.overtime}>Overtime {formatDurationText(entry.approved_overtime_minutes)}</Badge>}
              </span>
            </li>
          ))}
        </ul>
        {onLeave.length > 0 && (
          <section aria-label="On leave" className="mt-4">
            <h3 className="mb-2 text-sm font-semibold">On leave ({onLeave.length})</h3>
            <ul className="space-y-2">
              {onLeave.map((entry) => (
                <li key={entry.employee.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
                  <span className="flex items-center gap-2">
                    <Avatar size="xs" src={entry.employee.photo_url} alt={entry.employee.name} />
                    <span className="font-medium">{entry.employee.name}</span>
                    <span className="text-xs text-text-soft">{entry.employee.badge_id}</span>
                  </span>
                  <Badge tone={STATE_TONE.leave}>{leaveMarkLabel(entry.leave)}</Badge>
                </li>
              ))}
            </ul>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}
