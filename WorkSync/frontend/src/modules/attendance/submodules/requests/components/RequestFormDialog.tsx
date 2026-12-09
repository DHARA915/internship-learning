import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useAttendanceDay, useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { useAttendanceRequestMutations } from '@/hooks/queries/attendance/useAttendanceRequests';
import { formatWorked } from '@/utils/duration';
import { formatHoursMinutes, parseHoursMinutes } from '../../../shared/attendance.format';
import type { AttendanceRequest, RequestBody, RequestKind } from '../types/request.types';

/** `create` says which list the request is made from (the tab decides its kind); `edit` keeps the request's own kind. */
export type RequestFormTarget = { mode: 'create'; kind: RequestKind } | { mode: 'edit'; row: AttendanceRequest } | null;

interface Values {
  kind: RequestKind; attendance_date: string; activity_id: string; check_in_date: string; check_in_time: string; check_out_date: string; check_out_time: string;
  overtime: string; description: string;
}
const EMPTY: Values = { kind: 'attendance', attendance_date: '', activity_id: '', check_in_date: '', check_in_time: '', check_out_date: '', check_out_time: '', overtime: '', description: '' };
const ADD_NEW = 'new';

const fromRow = (row: AttendanceRequest): Values => ({
  kind: row.kind, attendance_date: row.attendance_date, activity_id: row.activity_id ? String(row.activity_id) : ADD_NEW, check_in_date: row.check_in_date ?? '', check_in_time: row.check_in_time ?? '',
  check_out_date: row.check_out_date ?? '', check_out_time: row.check_out_time ?? '', overtime: row.kind === 'overtime' ? formatHoursMinutes(row.overtime_minutes) : '', description: row.description,
});

/**
 * Horilla "Attendance Request" form: pick the day, then fix a check-in / check-out (or add a missed one) on the Attendance tab, or ask for overtime hours on the Overtime tab.
 * The day's real sessions and overtime are read from the server so the employee picks what exists; the server checks every rule again.
 */
export function RequestFormDialog({ target, onClose }: { target: RequestFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useAttendanceRequestMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setValues(target.mode === 'edit' ? fromRow(target.row) : { ...EMPTY, kind: target.kind });
  }, [target]);

  const dayList = useAttendances({ view: 'own', date_from: values.attendance_date, date_to: values.attendance_date, page: 1, per_page: 1 }, !!target && !!values.attendance_date);
  // The list keeps the previous day on screen while the next loads: only use it when it is the chosen date's day.
  const found = dayList.data?.data[0];
  const day = found?.attendance_date === values.attendance_date ? found : undefined;
  const { data: detail } = useAttendanceDay(day?.id);
  const sessions = useMemo(() => (detail?.sessions ?? []).filter((session) => session.check_out_at), [detail]);

  // A day that already has a check-in: start from it, so approving the request changes that timing instead of adding an overlapping one.
  const firstSessionId = sessions[0]?.id;
  useEffect(() => {
    if (!target || values.kind !== 'attendance' || values.activity_id !== '' || !firstSessionId) return;
    const session = sessions[0]!;
    setValues((previous) => (previous.activity_id !== '' ? previous : {
      ...previous, activity_id: String(session.id), check_in_date: session.check_in_date, check_in_time: session.check_in_time.slice(0, 5),
      check_out_date: session.check_out_date ?? '', check_out_time: session.check_out_time?.slice(0, 5) ?? '',
    }));
  }, [target, values.kind, values.activity_id, firstSessionId, sessions]);

  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));
  const pickSession = (value: string) => {
    const session = sessions.find((candidate) => String(candidate.id) === value);
    set(session
      ? { activity_id: value, check_in_date: session.check_in_date, check_in_time: session.check_in_time.slice(0, 5), check_out_date: session.check_out_date ?? '', check_out_time: session.check_out_time?.slice(0, 5) ?? '' }
      : { activity_id: value });
  };

  const submit = () => {
    const found: Record<string, string> = {};
    if (!values.attendance_date) found.attendance_date = 'Attendance date is required';
    if (!values.description.trim()) found.description = 'Request description is required';
    let body: RequestBody | null = null;
    if (values.kind === 'attendance') {
      for (const field of ['check_in_date', 'check_in_time', 'check_out_date', 'check_out_time'] as const) if (!values[field]) found[field] = 'Required';
      body = { kind: 'attendance', attendance_date: values.attendance_date, activity_id: values.activity_id && values.activity_id !== ADD_NEW ? Number(values.activity_id) : null,
        check_in_date: values.check_in_date, check_in_time: values.check_in_time, check_out_date: values.check_out_date, check_out_time: values.check_out_time, description: values.description.trim() };
    } else {
      const minutes = parseHoursMinutes(values.overtime);
      if (minutes === null || minutes < 1) found.overtime = 'Enter the overtime hours, for example 01:30';
      else body = { kind: 'overtime', attendance_date: values.attendance_date, overtime_minutes: minutes, description: values.description.trim() };
    }
    setErrors(found);
    if (Object.keys(found).length || !body) return;
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => toast.error(error.message);
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done(`${values.kind === 'overtime' ? 'Overtime' : 'Attendance'} request updated.`), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done(`${values.kind === 'overtime' ? 'Overtime' : 'Attendance'} request created.`), onError: fail });
  };

  // Each option says which session it is, when it ran and for how long, so two similar punches can be told apart.
  const sessionLabel = (session: (typeof sessions)[number], index: number) => {
    const minutes = session.check_out_at ? Math.floor((new Date(session.check_out_at).getTime() - new Date(session.check_in_at).getTime()) / 60_000) : 0;
    const nextDay = session.check_out_date && session.check_out_date !== session.check_in_date ? ` (${session.check_out_date})` : '';
    return `${index + 1}. ${session.check_in_time.slice(0, 5)} → ${session.check_out_time?.slice(0, 5)}${nextDay} · ${minutes < 1 ? 'under 1 min' : minutes < 60 ? `${minutes} min` : formatWorked(minutes * 60)}`;
  };
  const sessionOptions = [{ value: ADD_NEW, label: 'Add a new check-in / check-out (nothing to change)' },
    ...sessions.map((session, index) => ({ value: String(session.id), label: sessionLabel(session, index) }))];
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={`${editing ? 'Update ' : ''}${values.kind === 'overtime' ? 'Overtime' : 'Attendance'} Request`} footer={<Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <FormField type="date" name="attendance_date" id="ar-date" label="Attendance Date" required value={values.attendance_date}
            onChange={(value) => set({ attendance_date: value, activity_id: '', ...(editing ? {} : { check_in_date: value, check_out_date: value, check_in_time: '', check_out_time: '' }) })} error={errors.attendance_date} />
          {values.kind === 'attendance' ? (
            <>
              <FormField type="select" name="activity_id" id="ar-activity" label="Which check-in to change" className="sm:col-span-2" options={sessionOptions} value={values.activity_id || ADD_NEW} onChange={pickSession}
                helperText={values.attendance_date ? (day ? 'Pick the check-in to change (its time is replaced when approved), or add a missed one.' : 'No attendance on this day yet: the request adds one.') : undefined} />
              <FormField type="date" name="check_in_date" id="ar-in-date" label="Check-In Date" required value={values.check_in_date} onChange={(value) => set({ check_in_date: value })} error={errors.check_in_date} />
              <FormField type="time" name="check_in_time" id="ar-in-time" label="Check-In" required value={values.check_in_time} onChange={(value) => set({ check_in_time: value })} error={errors.check_in_time} />
              <FormField type="date" name="check_out_date" id="ar-out-date" label="Check-Out Date" required value={values.check_out_date} onChange={(value) => set({ check_out_date: value })} error={errors.check_out_date} />
              <FormField type="time" name="check_out_time" id="ar-out-time" label="Check-Out" required value={values.check_out_time} onChange={(value) => set({ check_out_time: value })} error={errors.check_out_time} />
            </>
          ) : (
            <>
              <FormField type="text" name="overtime" id="ar-overtime" label="Overtime Hours (HH:MM)" required placeholder="01:30" value={values.overtime} onChange={(value) => set({ overtime: value })} error={errors.overtime}
                helperText={values.attendance_date ? (day ? `Available on this day: ${formatHoursMinutes(day.overtime_minutes)}` : 'No attendance on this day.') : undefined} />
            </>
          )}
          <FormField type="textarea" name="description" id="ar-description" label="Request Description" required rows={3} maxLength={1000} className="sm:col-span-2"
            value={values.description} onChange={(value) => set({ description: value })} error={errors.description} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
