import { SquarePen } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { RowActionButton } from '@/components/common/DataTable';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatHoursMinutes } from '../../../shared/attendance.format';
import { statusLook } from '../../requests/constants/request.columns';
import type { AttendanceDetail } from '../services/attendance.service';
import type { SessionFormTarget } from './SessionFormDialog';

/** What goes inside a day's details window below its totals: why it is Pending, every check-in / check-out (HR may edit a closed one) and the requests made for it. */
export function AttendanceDayBody({ day, isPending, isError, onEdit }: { day: AttendanceDetail | undefined; isPending: boolean; isError: boolean; onEdit: (target: SessionFormTarget) => void }) {
  return (
    <>
      {isPending && <p className="text-sm text-text-soft">Loading…</p>}
      {isError && <p className="text-sm text-destructive">Could not load this attendance.</p>}
      {day && (
        <>
          {day.pending_reasons.length > 0 && (
            <section aria-label="Why this day is Pending" className="rounded-md border border-border bg-muted/40 px-4 py-3">
              <h3 className="text-sm font-semibold">Why this day is Pending</h3>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-text-soft">{day.pending_reasons.map((reason) => <li key={reason.code}>{reason.label}</li>)}</ul>
            </section>
          )}
          <section aria-label="Check-ins and check-outs">
            <h3 className="mb-2 text-sm font-semibold">Check-in / Check-out</h3>
            <ul className="space-y-1.5">
              {day.sessions.map((session) => (
                <li key={session.id} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
                  <span className="tabular-nums">{session.check_in_time.slice(0, 5)} → {session.check_out_time ? session.check_out_time.slice(0, 5) : 'Running'}
                    {session.check_out_date && session.check_out_date !== session.check_in_date && ` (${session.check_out_date})`}</span>
                  <span className="flex items-center gap-2 text-xs text-text-soft">
                    {session.source !== 'clock' && <Badge>{session.source}</Badge>}
                    {day.can.edit && session.check_out_at && session.check_out_date && (
                      <RowActionButton label="Edit check-in / check-out" onClick={() => onEdit({
                        mode: 'edit', dayId: day.id, sessionId: session.id, shift: day.shift,
                        values: { check_in_date: session.check_in_date, check_in_time: session.check_in_time.slice(0, 5), check_out_date: session.check_out_date!, check_out_time: session.check_out_time!.slice(0, 5) },
                      })}><SquarePen /></RowActionButton>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          {day.requests.length > 0 && (
            <section aria-label="Requests for this day">
              <h3 className="mb-2 text-sm font-semibold">Requests</h3>
              <ul className="space-y-1.5">
                {day.requests.map((request) => (
                  <li key={request.id} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
                    <span>{request.kind === 'overtime' ? `Overtime ${formatHoursMinutes(request.overtime_minutes)}` : request.kind === 'confirmation' ? 'Confirm day' : `Time change ${request.check_in_time}–${request.check_out_time}`} · {request.description}</span>
                    <Badge tone={STATE_TONE[statusLook(request.status, request.kind).state]}>{statusLook(request.status, request.kind).label}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
