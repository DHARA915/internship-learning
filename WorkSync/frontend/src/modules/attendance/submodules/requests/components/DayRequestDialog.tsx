import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useAttendanceDay, useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { useAttendanceRequestMutations, useShiftOn } from '@/hooks/queries/attendance/useAttendanceRequests';
import { formatDurationText, shortTime } from '../../../shared/attendance.format';
import { shiftLabel } from '../../../shared/shiftLabel';
import type { AttendanceDay, DayShift } from '../../attendances/types/attendance.types';
import type { AttendanceRequest, RequestBody } from '../types/request.types';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';

/** `create` from a row knows the day; `create` from the Create button picks a date; `edit` keeps the request's own type. */
export type DayRequestTarget = { mode: 'create'; day?: AttendanceDay } | { mode: 'edit'; row: AttendanceRequest } | null;

type AskType = 'confirmation' | 'attendance';
interface Values { date: string; type: AskType; reason: string; inDate: string; inTime: string; outDate: string; outTime: string }
/** Times other than the shift's are allowed (a forgotten or late punch is the usual reason); the note says how they will count. */
function shiftNote(shift: DayShift | null, values: Values): string {
  if (!shift?.start_time || !shift.end_time) return 'You can ask for any times that really happened. The manager sees your reason.';
  const base = `Your shift is ${shift.start_time}–${shift.end_time}. You can ask for other times if that is what happened; the manager sees your reason.`;
  if (shift.end_time <= shift.start_time || !values.inTime || !values.outTime) return base;
  const flags = [values.inTime > shift.start_time && 'late', values.outDate === values.inDate && values.outTime < shift.end_time && 'early out'].filter(Boolean);
  return flags.length ? `${base} These times are outside the shift, so the day will show ${flags.join(' and ')}.` : base;
}
const EMPTY: Values = { date: '', type: 'attendance', reason: '', inDate: '', inTime: '', outDate: '', outTime: '' };

/** Quick reasons per cause (tap to fill the reason, then add detail): the same causes the list gives for a Pending day. */
const HINTS: Record<string, string[]> = {
  late: ['Traffic or transport delay', 'My manager knew about it', 'I was on an urgent task'],
  early_out: ['I finished my work early', 'I left for an approved appointment', 'My manager allowed it'],
  short: ['Approved short leave or appointment', 'I worked from another place', 'My manager knew about it'],
  closed_automatically: ['I forgot to check out'],
  changed_by_hand: ['The corrected times are right'],
  not_reviewed: ['The hours are correct'],
};

/**
 * "Ask about a day": the employee's one dialog for a Pending (or any closed) day.
 *   1. Confirm this day as it is — the hours are right and only need a reason (late, left early, short ...).
 *   2. Change the check-in / check-out — a time is wrong or a check-out was forgotten.
 * Either goes to the manager or HR, who approve or reject it; an approval confirms the day. The dialog says why the day is Pending.
 */
export function DayRequestDialog({ target, onClose }: { target: DayRequestTarget; onClose: () => void }) {
  const editing = target?.mode === 'edit' ? target.row : null;
  const givenDay = target?.mode === 'create' ? target.day : undefined;
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState({ type: false, times: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useAttendanceRequestMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setTouched({ type: target.mode === 'edit', times: target.mode === 'edit' });
    setValues(target.mode === 'edit'
      ? { date: target.row.attendance_date, type: target.row.kind === 'confirmation' ? 'confirmation' : 'attendance', reason: target.row.description, inDate: target.row.check_in_date ?? '', inTime: target.row.check_in_time ?? '', outDate: target.row.check_out_date ?? '', outTime: target.row.check_out_time ?? '' }
      : { ...EMPTY, date: target.day?.attendance_date ?? '' });
  }, [target]);

  // The day: handed over by the row, or looked up by the date typed. The list keeps the previous day on screen while the next loads, so check the date.
  const lookup = useAttendances({ view: 'own', date_from: values.date, date_to: values.date, page: 1, per_page: 1 }, !!target && !givenDay && !!values.date);
  const found = lookup.data?.data[0];
  const day: AttendanceDay | undefined = givenDay ?? (found?.attendance_date === values.date ? found : undefined);
  const { data: detail } = useAttendanceDay(day?.id);
  // A day with no attendance yet has no shift on record: ask for the one the employee works on that date.
  const shiftLookup = useShiftOn(values.date, !!target && !day);
  const shift = day ? day.shift : (shiftLookup.data?.shift ?? null);
  const firstIn = detail?.sessions[0];
  const lastOut = [...(detail?.sessions ?? [])].reverse().find((session) => session.check_out_at);

  const running = day?.clock_status === 'working';
  const confirmed = !!day?.is_validated;
  const pending = !!day && !running && !confirmed;
  const waiting = day?.open_request && day.open_request.id !== editing?.id ? day.open_request : null;
  const reasons = useMemo(() => day?.pending_reasons ?? [], [day]);
  const mainReason = reasons[0]?.code ?? 'not_reviewed';

  // Start with the answer that fits: a forgotten check-out needs a time change; the other causes usually only need a reason.
  useEffect(() => {
    if (!target || touched.type || editing) return;
    const fits: AskType = pending && !reasons.some((reason) => reason.code === 'closed_automatically') ? 'confirmation' : 'attendance';
    setValues((previous) => (previous.type === fits ? previous : { ...previous, type: fits }));
  }, [target, touched.type, editing, pending, reasons]);

  // A time change starts from the day's real first check-in and last check-out.
  useEffect(() => {
    if (!target || editing || touched.times || values.type !== 'attendance' || !firstIn) return;
    setValues((previous) => (previous.inTime || !firstIn ? previous : {
      ...previous, inDate: firstIn.check_in_date, inTime: firstIn.check_in_time.slice(0, 5), outDate: lastOut?.check_out_date ?? previous.outDate, outTime: lastOut?.check_out_time?.slice(0, 5) ?? previous.outTime,
    }));
  }, [target, editing, touched.times, values.type, firstIn, lastOut]);

  const hints = useMemo(() => HINTS[mainReason] ?? HINTS.not_reviewed!, [mainReason]);
  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));

  const submit = () => {
    const found: Record<string, string> = {};
    if (!values.date) found.date = 'Attendance date is required';
    if (!values.reason.trim()) found.reason = 'Reason is required';
    if (!editing && waiting) found.date = 'A request for this day is already waiting.';
    if (!editing && running) found.date = 'You are still checked in on this day. Check out first.';
    if (!editing && confirmed && !found.date) found.date = 'This day is already confirmed and cannot be changed.';
    if (values.type === 'confirmation' && !editing && day && !pending && !confirmed && !found.date) found.type = 'This day cannot be confirmed yet.';
    if (values.type === 'confirmation' && !editing && !day && !found.date) found.type = 'There is no attendance on this day to confirm.';
    let body: RequestBody | null = null;
    if (values.type === 'attendance') {
      for (const [key, value] of [['inDate', values.inDate], ['inTime', values.inTime], ['outDate', values.outDate], ['outTime', values.outTime]] as const) if (!value) found[key] = 'Required';
      const length = new Date(`${values.outDate}T${values.outTime}`).getTime() - new Date(`${values.inDate}T${values.inTime}`).getTime();
      if (!found.inTime && !found.outTime && !(length >= 60_000)) found.outTime = 'Check-out must be at least 1 minute after check-in';
      body = { kind: 'attendance', attendance_date: values.date, check_in_date: values.inDate, check_in_time: values.inTime, check_out_date: values.outDate, check_out_time: values.outTime, description: values.reason.trim() };
    } else {
      body = { kind: 'confirmation', attendance_date: values.date, description: values.reason.trim() };
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const noun = values.type === 'confirmation' ? 'Confirmation request' : 'Time change request';
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => toast.error(error.message);
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done(`${noun} updated.`), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done(`${noun} sent.`), onError: fail });
  };

  const title = editing ? 'Update Request' : 'Ask About This Day';
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="lg" title={title} footer={(
        <>
          {values.date && (day || !shiftLookup.isPending) && <Badge className="mr-auto" title="The shift of this day">{shiftLabel(shift)}</Badge>}
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : editing ? 'Save' : 'Send Request'}</Button>
        </>
      )}>
        <div className="space-y-4">
          {!givenDay && !editing && (
            <FormField type="date" name="date" id="dr-date" label="Attendance Date" required value={values.date} className="max-w-[240px]"
              onChange={(value) => { setTouched({ type: false, times: false }); set({ date: value, inDate: '', inTime: '', outDate: '', outTime: '' }); }} error={errors.date} />
          )}
          {errors.date && (givenDay || editing) && <p className="text-xs text-destructive">{errors.date}</p>}

          {values.date && (
            <section aria-label="This day" className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm">
              {day ? (
                <>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <strong>{day.attendance_date}</strong>
                    <span>{day.shift?.name ?? 'No shift'}</span>
                    <span className="tabular-nums">{shortTime(day.check_in_time) ?? '-'} → {running ? 'Running' : (shortTime(day.check_out_time) ?? '-')}</span>
                    <span>Worked {formatDurationText(day.worked_minutes)}</span>
                    {running ? <Badge tone={STATE_TONE.working}>Working</Badge> : confirmed ? <Badge tone={STATE_TONE.confirmed}>Confirmed</Badge> : <Badge tone={STATE_TONE.pending}>Pending</Badge>}
                  </p>
                  {pending && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-foreground">Why this day is Pending</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-text-soft">{reasons.map((reason) => <li key={reason.code}>{reason.label}</li>)}</ul>
                    </div>
                  )}
                  {confirmed && <p className="mt-2 text-destructive">This day is already Confirmed and cannot be changed.</p>}
                  {running && <p className="mt-2 text-destructive">You are still checked in on this day. Check out first.</p>}
                  {waiting && <p className="mt-2 text-destructive">A {waiting.kind === 'confirmation' ? 'confirmation' : 'time change'} request for this day is already waiting. Edit or delete it from Attendance Requests.</p>}
                </>
              ) : (
                <p className="text-text-soft">There is no attendance on this day yet. You can ask for a check-in and check-out to be added.</p>
              )}
            </section>
          )}

          <FormField type="radio" name="type" id="dr-type" label="What do you want to ask?" value={values.type} disabled={!!editing} error={errors.type}
            options={[
              { label: 'Confirm this day as it is. The hours are right, I only need to explain.', value: 'confirmation', disabled: !pending && !editing },
              { label: 'Change the check-in / check-out. A time is wrong or I forgot to check out.', value: 'attendance' },
            ]}
            onChange={(value) => { setTouched((previous) => ({ ...previous, type: true })); set({ type: value as AskType }); }} />

          {values.type === 'attendance' && (
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <FormField type="date" name="inDate" id="dr-in-date" label="Check-In Date" required value={values.inDate} onChange={(value) => { setTouched((previous) => ({ ...previous, times: true })); set({ inDate: value }); }} error={errors.inDate} />
              <FormField type="time" name="inTime" id="dr-in-time" label="Check-In" required value={values.inTime} onChange={(value) => { setTouched((previous) => ({ ...previous, times: true })); set({ inTime: value }); }} error={errors.inTime} />
              <FormField type="date" name="outDate" id="dr-out-date" label="Check-Out Date" required value={values.outDate} onChange={(value) => { setTouched((previous) => ({ ...previous, times: true })); set({ outDate: value }); }} error={errors.outDate} />
              <FormField type="time" name="outTime" id="dr-out-time" label="Check-Out" required value={values.outTime} onChange={(value) => { setTouched((previous) => ({ ...previous, times: true })); set({ outTime: value }); }} error={errors.outTime}
                helperText="Only the first check-in and the last check-out of the day change. Check-ins in between stay." />
              <p className="text-xs text-text-soft sm:col-span-2" data-testid="shift-note">{shiftNote(shift, values)}</p>
            </div>
          )}

          <div>
            <FormField type="textarea" name="reason" id="dr-reason" label="Reason" required rows={3} maxLength={1000} value={values.reason} onChange={(value) => set({ reason: value })} error={errors.reason}
              placeholder={values.type === 'confirmation' ? 'Why is the day right as it is? For example why you were late.' : 'Why do the times need to change?'} />
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quick reasons">
              {hints.map((hint) => (
                <Button key={hint} type="button" variant="outline" size="sm" className="h-7 px-2.5 text-xs" onClick={() => set({ reason: values.reason.trim() ? `${values.reason.trim()}; ${hint}` : hint })}>{hint}</Button>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
