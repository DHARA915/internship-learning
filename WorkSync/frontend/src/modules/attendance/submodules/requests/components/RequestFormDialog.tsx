import { useEffect, useRef, useState } from 'react';
import { Controller, useWatch, type Resolver } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { useAttendanceRequestMutations, useShiftOn } from '@/hooks/queries/attendance/useAttendanceRequests';
import { MIN_OVERTIME_MINUTES, formatHoursMinutes, maskHoursMinutes, parseHoursMinutes } from '../../../shared/attendance.format';
import { shiftLabel } from '../../../shared/shiftLabel';
import { overtimeRequestSchema, type OvertimeRules, type OvertimeValues } from '../schemas/overtimeRequest.schema';
import type { AttendanceRequest } from '../types/request.types';

export type RequestFormTarget = { mode: 'create'; /** Start on this day (from an Attendances row). */ date?: string } | { mode: 'edit'; row: AttendanceRequest } | null;

const EMPTY: OvertimeValues = { date: '', overtime: '', description: '' };

/**
 * Overtime request (the Overtime Requests tab): pick the day and the hours are filled from that day's own overtime. The employee may
 * lower them, never raise them. Time changes and confirmations are the other dialog (DayRequestDialog).
 * The day's real overtime is read from the server; the server checks every rule again.
 */
export function RequestFormDialog({ target, onClose }: { target: RequestFormTarget; onClose: () => void }) {
  // The hours start as the day's overtime; once the employee types in the field they are theirs to keep.
  const [overtimeEdited, setOvertimeEdited] = useState(false);
  const mutations = useAttendanceRequestMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  // What the day allows decides the rules, so the resolver reads the latest ones when the form is validated.
  const rules = useRef<OvertimeRules>({ editing: false, hasDay: false, available: 0, alreadyApproved: false });
  const resolver: Resolver<OvertimeValues> = (formValues, context, options) => zodResolver(overtimeRequestSchema(rules.current))(formValues, context, options);
  // The hours are filled from the day's overtime, so only the date and the reason are kept as a draft.
  const { control, handleSubmit, reset, setError, setValue, getValues, applyDraft, clearDraft, formState: { errors } } = useDraftForm<OvertimeValues>({ resolver, defaultValues: EMPTY }, { key: target?.mode === 'create' ? `overtime-request:${target.date ?? 'any'}` : null, omit: ['overtime'] });
  const values = useWatch({ control }) as OvertimeValues;

  useEffect(() => {
    if (!target) return;
    setOvertimeEdited(target.mode === 'edit');
    reset(target.mode === 'edit' ? { date: target.row.attendance_date, overtime: formatHoursMinutes(target.row.overtime_minutes), description: target.row.description } : applyDraft({ ...EMPTY, date: target.date ?? '' }));
  }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const dayList = useAttendances({ view: 'own', date_from: values.date, date_to: values.date, page: 1, per_page: 1 }, !!target && !!values.date);
  // The list keeps the previous day on screen while the next loads: only use it when it is the chosen date's day.
  const found = dayList.data?.data[0];
  const day = found?.attendance_date === values.date ? found : undefined;
  const available = day?.overtime_minutes ?? 0;
  const shiftLookup = useShiftOn(values.date, !!target && !day);
  const shift = day ? day.shift : (shiftLookup.data?.shift ?? null);

  useEffect(() => {
    rules.current = { editing: !!editing, hasDay: !!day, available, alreadyApproved: day?.ot_status === 'approved' };
  }, [editing, day, available]);
  useEffect(() => {
    if (!target || overtimeEdited || !day || available <= 0) return;
    if (getValues('overtime') !== formatHoursMinutes(available)) setValue('overtime', formatHoursMinutes(available), { shouldValidate: !!errors.overtime });
  }, [target, overtimeEdited, day, available, getValues, setValue, errors.overtime]);
  if (!target) return null;

  const submit = handleSubmit((formValues) => {
    const minutes = parseHoursMinutes(formValues.overtime);
    if (minutes === null) return;
    const body = { kind: 'overtime' as const, attendance_date: formValues.date, overtime_minutes: minutes, description: formValues.description.trim() };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Overtime request updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Overtime request created.'), onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Overtime Request' : 'Overtime Request'} footer={(
        <>
          {values.date && (day || !shiftLookup.isPending) && <Badge className="mr-auto" title="The shift of this day">{shiftLabel(shift)}</Badge>}
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="date" type="date" id="ar-date" label="Attendance Date" required
            onValueChange={() => { setOvertimeEdited(false); if (!editing) setValue('overtime', ''); }} />
          <Controller control={control} name="overtime" render={({ field, fieldState }) => (
            <FormField type="text" name="overtime" id="ar-overtime" label="Overtime Hours (HH:MM)" required placeholder="01:30" value={field.value} error={fieldState.error?.message}
              onChange={(value) => { setOvertimeEdited(true); field.onChange(maskHoursMinutes(value)); }} onBlur={field.onBlur} inputRef={field.ref} maxLength={5}
              helperText={values.date ? (day ? (available > 0 ? `Overtime on this day: ${formatHoursMinutes(available)}. You can lower it (at least ${MIN_OVERTIME_MINUTES} minutes), not raise it.` : `There is no overtime on this day (it counts from ${MIN_OVERTIME_MINUTES} minutes beyond the shift).`) : 'No attendance on this day.') : 'Pick the day first: the hours are filled from your attendance.'} />
          )} />
          <ControlledField control={control} name="description" type="textarea" id="ar-description" label="Request Description" required rows={3} maxLength={1000} className="sm:col-span-2" />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
