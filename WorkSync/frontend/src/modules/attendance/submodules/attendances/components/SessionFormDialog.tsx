import { useEffect, useRef } from 'react';
import { type Resolver } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceMutations } from '@/hooks/queries/attendance/useAttendances';
import { shiftLabel } from '../../../shared/shiftLabel';
import { sessionSchema, type SessionFormValues } from '../schemas/session.schema';
import type { DayShift, SessionValues } from '../types/attendance.types';

export type SessionFormTarget =
  | { mode: 'edit'; dayId: number; sessionId: number; values: SessionValues; /** The day's shift, shown in the footer. */ shift?: DayShift | null }
  | { mode: 'create'; /** Start on this employee (from their profile). */ employeeId?: number }
  | null;

const EMPTY: SessionFormValues = {
  employee_id: '', attendance_date: '', notes: '', check_in_date: '', check_in_time: '', check_out_date: '', check_out_time: '',
};

/** HR corrects one check-in / check-out of a day ("edit") or adds a missed day ("create"); the server checks overlaps, the future and the 24 hour limit. */
export function SessionFormDialog({ target, onClose }: { target: SessionFormTarget; onClose: () => void }) {
  const mutations = useAttendanceMutations();
  const { data: lookups } = useScopedLookups(target?.mode === 'create' ? 'attendance.attendance.create' : undefined);
  const busy = mutations.editSession.isPending || mutations.create.isPending;
  // Whether the employee and the date are asked for depends on the mode, so the resolver reads it when the form is validated.
  const creating = useRef(false);
  const resolver: Resolver<SessionFormValues> = (values, context, options) => zodResolver(sessionSchema(creating.current))(values, context, options);
  const { control, handleSubmit, reset, setError, setValue, getValues, applyDraft, clearDraft } = useDraftForm<SessionFormValues>({ resolver, defaultValues: EMPTY }, { key: target?.mode === 'create' ? `attendance-session:${target.employeeId ?? 'any'}` : null });
  useEffect(() => {
    if (!target) return;
    creating.current = target.mode === 'create';
    reset(target.mode === 'edit' ? { ...EMPTY, ...target.values } : applyDraft({ ...EMPTY, employee_id: target.employeeId ? String(target.employeeId) : '' }));
  }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!target) return null;

  const submit = handleSubmit((values) => {
    const session: SessionValues = { check_in_date: values.check_in_date, check_in_time: values.check_in_time, check_out_date: values.check_out_date, check_out_time: values.check_out_time };
    const done = (message: string) => () => { toast.success(message); if (target.mode === 'create') clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (target.mode === 'edit') mutations.editSession.mutate({ id: target.dayId, sessionId: target.sessionId, values: session }, { onSuccess: done('Attendance updated.'), onError: fail });
    else mutations.create.mutate({ ...session, employee_id: Number(values.employee_id), attendance_date: values.attendance_date, notes: values.notes || undefined }, { onSuccess: done('Attendance created.'), onError: fail });
  });

  const employeeOptions = (lookups?.employees ?? []).map((employee) => ({ value: String(employee.id), label: employee.name }));
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={target.mode === 'edit' ? 'Update Attendance' : 'Create Attendance'} footer={(
        <>
          {target.mode === 'edit' && <Badge className="mr-auto" title="The shift of this day">{shiftLabel(target.shift)}</Badge>}
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          {target.mode === 'create' && (
            <>
              <ControlledField control={control} name="employee_id" type="select" id="sf-employee" label="Employee" required options={employeeOptions} />
              <ControlledField control={control} name="attendance_date" type="date" id="sf-date" label="Attendance Date" required
                onValueChange={(value) => { if (!getValues('check_in_date')) setValue('check_in_date', value, { shouldValidate: true }); if (!getValues('check_out_date')) setValue('check_out_date', value, { shouldValidate: true }); }} />
            </>
          )}
          <ControlledField control={control} name="check_in_date" type="date" id="sf-in-date" label="Check-In Date" required />
          <ControlledField control={control} name="check_in_time" type="time" id="sf-in-time" label="Check-In" required />
          <ControlledField control={control} name="check_out_date" type="date" id="sf-out-date" label="Check-Out Date" required />
          <ControlledField control={control} name="check_out_time" type="time" id="sf-out-time" label="Check-Out" required />
          {target.mode === 'create' && <ControlledField control={control} name="notes" type="textarea" id="sf-notes" label="Notes" rows={2} maxLength={500} className="sm:col-span-2" />}
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
