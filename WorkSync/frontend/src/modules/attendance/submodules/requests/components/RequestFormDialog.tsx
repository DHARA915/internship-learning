import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { useAttendanceRequestMutations, useShiftOn } from '@/hooks/queries/attendance/useAttendanceRequests';
import { MIN_OVERTIME_MINUTES, formatHoursMinutes, maskHoursMinutes, parseHoursMinutes } from '../../../shared/attendance.format';
import { shiftLabel } from '../../../shared/shiftLabel';
import type { AttendanceRequest } from '../types/request.types';

export type RequestFormTarget = { mode: 'create'; /** Start on this day (from an Attendances row). */ date?: string } | { mode: 'edit'; row: AttendanceRequest } | null;

interface Values { date: string; overtime: string; description: string }
const EMPTY: Values = { date: '', overtime: '', description: '' };

/**
 * Overtime request (the Overtime Requests tab): pick the day and the hours are filled from that day's own overtime. The employee may
 * lower them, never raise them. Time changes and confirmations are the other dialog (DayRequestDialog).
 * The day's real overtime is read from the server; the server checks every rule again.
 */
export function RequestFormDialog({ target, onClose }: { target: RequestFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The hours start as the day's overtime; once the employee types in the field they are theirs to keep.
  const [overtimeEdited, setOvertimeEdited] = useState(false);
  const mutations = useAttendanceRequestMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setOvertimeEdited(target.mode === 'edit');
    setValues(target.mode === 'edit' ? { date: target.row.attendance_date, overtime: formatHoursMinutes(target.row.overtime_minutes), description: target.row.description } : { ...EMPTY, date: target.date ?? '' });
  }, [target]);

  const dayList = useAttendances({ view: 'own', date_from: values.date, date_to: values.date, page: 1, per_page: 1 }, !!target && !!values.date);
  // The list keeps the previous day on screen while the next loads: only use it when it is the chosen date's day.
  const found = dayList.data?.data[0];
  const day = found?.attendance_date === values.date ? found : undefined;
  const available = day?.overtime_minutes ?? 0;
  const shiftLookup = useShiftOn(values.date, !!target && !day);
  const shift = day ? day.shift : (shiftLookup.data?.shift ?? null);

  useEffect(() => {
    if (!target || overtimeEdited || !day || available <= 0) return;
    setValues((previous) => (previous.overtime === formatHoursMinutes(available) ? previous : { ...previous, overtime: formatHoursMinutes(available) }));
  }, [target, overtimeEdited, day, available]);

  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));

  const submit = () => {
    const problems: Record<string, string> = {};
    if (!values.date) problems.date = 'Attendance date is required';
    if (!values.description.trim()) problems.description = 'Request description is required';
    const minutes = parseHoursMinutes(values.overtime);
    if (values.date && !day) problems.overtime = 'There is no attendance on this day.';
    else if (day && !editing && day.ot_status === 'approved') problems.overtime = 'Overtime for this day is already approved.';
    else if (day && available <= 0) problems.overtime = 'There is no overtime on this day.';
    else if (minutes === null || minutes < MIN_OVERTIME_MINUTES) problems.overtime = `Overtime must be at least ${MIN_OVERTIME_MINUTES} minutes, for example 00:30 or 01:30`;
    else if (day && minutes > available) problems.overtime = `At most ${formatHoursMinutes(available)}: the overtime on this day.`;
    setErrors(problems);
    if (Object.keys(problems).length || minutes === null) return;
    const body = { kind: 'overtime' as const, attendance_date: values.date, overtime_minutes: minutes, description: values.description.trim() };
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => toast.error(error.message);
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Overtime request updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Overtime request created.'), onError: fail });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Overtime Request' : 'Overtime Request'} footer={(
        <>
          {values.date && (day || !shiftLookup.isPending) && <Badge className="mr-auto" title="The shift of this day">{shiftLabel(shift)}</Badge>}
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <FormField type="date" name="attendance_date" id="ar-date" label="Attendance Date" required value={values.date} error={errors.date}
            onChange={(value) => { setOvertimeEdited(false); set({ date: value, ...(editing ? {} : { overtime: '' }) }); }} />
          <FormField type="text" name="overtime" id="ar-overtime" label="Overtime Hours (HH:MM)" required placeholder="01:30" value={values.overtime} error={errors.overtime}
            onChange={(value) => { setOvertimeEdited(true); set({ overtime: maskHoursMinutes(value) }); }} maxLength={5}
            helperText={values.date ? (day ? (available > 0 ? `Overtime on this day: ${formatHoursMinutes(available)}. You can lower it (at least ${MIN_OVERTIME_MINUTES} minutes), not raise it.` : `There is no overtime on this day (it counts from ${MIN_OVERTIME_MINUTES} minutes beyond the shift).`) : 'No attendance on this day.') : 'Pick the day first: the hours are filled from your attendance.'} />
          <FormField type="textarea" name="description" id="ar-description" label="Request Description" required rows={3} maxLength={1000} className="sm:col-span-2"
            value={values.description} onChange={(value) => set({ description: value })} error={errors.description} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
