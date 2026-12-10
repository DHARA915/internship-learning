import { SquarePen } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { statusLook } from '../../requests/constants/request.columns';
import { RowActionButton } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { DetailNav } from '@/components/common/DetailNav';
import { useAttendanceDay } from '@/hooks/queries/attendance/useAttendances';
import { CREDIT_LABEL, formatHoursMinutes } from '../../../shared/attendance.format';
import { OVERTIME_LABEL } from '../constants/attendance.columns';
import type { AttendanceRequest } from '../../requests/types/request.types';
import type { AttendanceDay } from '../types/attendance.types';
import type { SessionFormTarget } from './SessionFormDialog';
import { STATE_TONE } from '@/components/common/stateColors';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div><dt className="text-xs text-text-soft">{label}</dt><dd className="text-sm font-medium tabular-nums">{value}</dd></div>
);

/** One day: its totals, every check-in / check-out (HR may edit a closed one) and the requests made for it. */
export function AttendanceDetailDialog({ dayId, dayIds, onNavigate, onClose, onEdit, onAsk, onApplyOvertime, onEditOvertime, onReview }: {
  dayId: number | null; /** The days of the list behind this window, for ‹ ›. */ dayIds: number[]; onNavigate: (id: number) => void; onClose: () => void; onEdit: (target: SessionFormTarget) => void;
  /** The employee asks about this day (confirm it or change its times). */
  onAsk: (day: AttendanceDay) => void; /** The employee applies for this day's overtime / changes their pending overtime request. */ onApplyOvertime: (day: AttendanceDay) => void; onEditOvertime: (request: AttendanceRequest) => void; /** Opens a waiting request (confirmation / time change, or overtime) to approve or reject it. */ onReview: (requestId: number) => void;
}) {
  const { data: day, isPending, isError } = useAttendanceDay(dayId ?? undefined);
  if (!dayId) return null;
  // Every button says what it does; which ones show depends on who is looking at which day (the server decides, `can`).
  // The employee's own overtime request that still waits (or was rejected) can be changed from here.
  const pendingOvertime = day?.requests.find((request) => request.kind === 'overtime' && request.can.edit);
  const footer = day ? (
    <>
      {day.can.request && <Button variant="outline" onClick={() => onAsk(day)}>Ask About This Day</Button>}
      {day.can.request_overtime && !pendingOvertime && <Button variant="outline" onClick={() => onApplyOvertime(day)}>Apply Overtime Request</Button>}
      {pendingOvertime && <Button variant="outline" onClick={() => onEditOvertime(pendingOvertime)}>Edit Overtime Request</Button>}
      {day.can.review && day.open_request && <Button variant="outline" onClick={() => onReview(day.open_request!.id)}>Review Request</Button>}
      {day.can.review_overtime && day.open_overtime && <Button variant="outline" onClick={() => onReview(day.open_overtime!.id)}>Review Overtime Request</Button>}
    </>
  ) : undefined;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="lg" title={day ? `${day.employee.name} · ${day.attendance_date}` : 'Attendance'} footer={footer} headerActions={<DetailNav ids={dayIds} current={dayId} onNavigate={onNavigate} />}>
        {isPending && <p className="text-sm text-text-soft">Loading…</p>}
        {isError && <p className="text-sm text-destructive">Could not load this attendance.</p>}
        {day && (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fact label="Shift" value={day.shift?.name ?? '-'} />
              <Fact label="At Work" value={formatHoursMinutes(day.worked_minutes)} />
              <Fact label="Break" value={formatHoursMinutes(day.break_minutes)} />
              <Fact label="Late" value={formatHoursMinutes(day.late_minutes)} />
              <Fact label="Early Out" value={formatHoursMinutes(day.early_out_minutes)} />
              <Fact label="Short" value={formatHoursMinutes(day.short_minutes)} />
              <Fact label="Day Credit" value={day.day_credit ? CREDIT_LABEL[day.day_credit] : '-'} />
              <Fact label="Overtime Worked" value={formatHoursMinutes(day.overtime_minutes)} />
              <div>
                <dt className="text-xs text-text-soft">Overtime Approved</dt>
                <dd className="mt-0.5 text-sm font-medium">
                  {day.ot_status === 'approved' ? <Badge tone={STATE_TONE.overtime}>{formatHoursMinutes(day.approved_overtime_minutes)}</Badge>
                    : <Badge tone={STATE_TONE[day.ot_status === 'pending' ? 'pending' : day.ot_status === 'rejected' ? 'rejected' : 'none']}>{OVERTIME_LABEL[day.ot_status]}</Badge>}
                </dd>
              </div>
            </dl>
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
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
