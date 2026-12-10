import { useEffect } from 'react';
import { toast } from 'sonner';
import { LogIn, LogOut } from 'lucide-react';
import { useAttendanceClock, useAttendanceClockMutations } from '@/hooks/queries/attendance/useAttendanceClock';
import { useWorkedSeconds } from '@/hooks/common/useWorkedSeconds';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { formatClock, formatWorked } from '@/utils/duration';
import { Button } from '@/components/ui/button';
import type { ClockState } from '@/modules/attendance';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';

const NOTICE_KEY = 'ws.attendance.autoClosedNotice';
/** Tells the employee once that an earlier day was closed for them. */
function useAutoClosedNotice(clockState: ClockState | undefined) {
  const notice = clockState?.auto_closed;
  useEffect(() => {
    if (!notice) return;
    try {
      if (sessionStorage.getItem(NOTICE_KEY) === notice.closed_at) return;
      sessionStorage.setItem(NOTICE_KEY, notice.closed_at);
    } catch { /* private window: show it again next time */ }
    toast.warning(`Your clock on ${notice.attendance_date} was closed automatically at ${notice.closed_label}. If that is wrong, ask your manager or HR to correct it.`, { duration: 15_000 });
  }, [notice]);
}

/**
 * The Check-in / Check-out clock in the top bar (Horilla): "Check-in" when idle; while a session runs it shows the time
 * worked today and turns into "Check Out" on hover. Only for people who hold the clock permission and have an employee profile.
 */
export function AttendanceClock() {
  const { can, employeeId } = usePermission();
  const enabled = can(P.attendanceClock.use) && employeeId !== null;
  const { data: clockState, dataUpdatedAt, isError } = useAttendanceClock(enabled);
  const { checkIn, checkOut } = useAttendanceClockMutations();
  const worked = useWorkedSeconds(clockState, dataUpdatedAt);
  useAutoClosedNotice(clockState);
  if (!enabled || (!clockState && !isError)) return null;

  const running = clockState?.status === 'running';
  const busy = checkIn.isPending || checkOut.isPending;
  const fail = (error: Error) => toast.error(error.message);

  return (
    <div className="flex items-center gap-2">
      {clockState?.leave_today && (
        <Badge tone={STATE_TONE.leave} className="hidden sm:inline-flex" title={`You are on approved leave today (${clockState.leave_today.part === 'full' ? 'full day' : clockState.leave_today.part === 'first_half' ? 'first half' : 'second half'}). You can still check in.`}>
          On {clockState.leave_today.leave_type}
        </Badge>
      )}
      {!running && (
        <span className="hidden items-center rounded-md bg-success-soft px-3 py-1.5 text-sm font-semibold tabular-nums text-success sm:inline-flex" title="Total working time today" aria-label={`Total working time today ${formatWorked(worked)}`}>
          {formatClock(worked)}
        </span>
      )}
      {running ? (
        <Button size="toolbar" variant="ghost" disabled={busy} aria-label="Check out" title={`Checked in. Worked today ${formatWorked(worked)}`}
          className="group h-10 min-w-[140px] rounded-md bg-danger-soft px-4 text-sm font-semibold tabular-nums text-danger-text hover:opacity-80"
          onClick={() => checkOut.mutate(undefined, { onSuccess: (state) => toast.success(`Checked out. Worked today ${formatWorked(state.worked_seconds)}.`), onError: fail })}>
          <LogOut className="size-4" />
          <span className="group-hover:hidden group-focus-visible:hidden">{formatClock(worked)}</span>
          <span className="hidden group-hover:inline group-focus-visible:inline">Check Out</span>
        </Button>
      ) : (
        <Button size="toolbar" variant="ghost" disabled={busy} aria-label="Check in"
          className="h-10 rounded-md bg-success-soft px-4 text-sm font-semibold text-success hover:opacity-80"
          onClick={() => checkIn.mutate(undefined, { onSuccess: () => toast.success('Checked in.'), onError: fail })}>
          <LogIn className="size-4" /> Check-in
        </Button>
      )}
    </div>
  );
}
