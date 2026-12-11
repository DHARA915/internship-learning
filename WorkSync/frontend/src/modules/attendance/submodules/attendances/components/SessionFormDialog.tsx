import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceMutations } from '@/hooks/queries/attendance/useAttendances';
import { shiftLabel } from '../../../shared/shiftLabel';
import type { DayShift, SessionValues } from '../types/attendance.types';

export type SessionFormTarget =
  | { mode: 'edit'; dayId: number; sessionId: number; values: SessionValues; /** The day's shift, shown in the footer. */ shift?: DayShift | null }
  | { mode: 'create'; /** Start on this employee (from their profile). */ employeeId?: number }
  | null;

const EMPTY: SessionValues & { employee_id: string; attendance_date: string; notes: string } = {
  employee_id: '', attendance_date: '', notes: '', check_in_date: '', check_in_time: '', check_out_date: '', check_out_time: '',
};

/** HR corrects one check-in / check-out of a day ("edit") or adds a missed day ("create"); the server checks overlaps, the future and the 24 hour limit. */
export function SessionFormDialog({ target, onClose }: { target: SessionFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useAttendanceMutations();
  const { data: lookups } = useScopedLookups(target?.mode === 'create' ? 'attendance.attendance.create' : undefined);
  const busy = mutations.editSession.isPending || mutations.create.isPending;
  useEffect(() => {
    if (!target) return;
    setErrors({});
    setValues(target.mode === 'edit' ? { ...EMPTY, ...target.values } : { ...EMPTY, employee_id: target.employeeId ? String(target.employeeId) : '' });
  }, [target]);
  if (!target) return null;
  const set = (patch: Partial<typeof EMPTY>) => setValues((previous) => ({ ...previous, ...patch }));

  const submit = () => {
    const found: Record<string, string> = {};
    if (target.mode === 'create') {
      if (!values.employee_id) found.employee_id = 'Employee is required';
      if (!values.attendance_date) found.attendance_date = 'Attendance date is required';
    }
    for (const field of ['check_in_date', 'check_in_time', 'check_out_date', 'check_out_time'] as const) if (!values[field]) found[field] = 'Required';
    setErrors(found);
    if (Object.keys(found).length) return;
    const session: SessionValues = { check_in_date: values.check_in_date, check_in_time: values.check_in_time, check_out_date: values.check_out_date, check_out_time: values.check_out_time };
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => toast.error(error.message);
    if (target.mode === 'edit') mutations.editSession.mutate({ id: target.dayId, sessionId: target.sessionId, values: session }, { onSuccess: done('Attendance updated.'), onError: fail });
    else mutations.create.mutate({ ...session, employee_id: Number(values.employee_id), attendance_date: values.attendance_date, notes: values.notes || undefined }, { onSuccess: done('Attendance created.'), onError: fail });
  };

  const employeeOptions = (lookups?.employees ?? []).map((employee) => ({ value: String(employee.id), label: employee.name }));
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={target.mode === 'edit' ? 'Update Attendance' : 'Create Attendance'} footer={(
        <>
          {target.mode === 'edit' && <Badge className="mr-auto" title="The shift of this day">{shiftLabel(target.shift)}</Badge>}
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {target.mode === 'create' && (
            <>
              <FormField type="select" name="employee_id" id="sf-employee" label="Employee" required options={employeeOptions} value={values.employee_id} onChange={(value) => set({ employee_id: value })} error={errors.employee_id} />
              <FormField type="date" name="attendance_date" id="sf-date" label="Attendance Date" required value={values.attendance_date}
                onChange={(value) => set({ attendance_date: value, check_in_date: values.check_in_date || value, check_out_date: values.check_out_date || value })} error={errors.attendance_date} />
            </>
          )}
          <FormField type="date" name="check_in_date" id="sf-in-date" label="Check-In Date" required value={values.check_in_date} onChange={(value) => set({ check_in_date: value })} error={errors.check_in_date} />
          <FormField type="time" name="check_in_time" id="sf-in-time" label="Check-In" required value={values.check_in_time} onChange={(value) => set({ check_in_time: value })} error={errors.check_in_time} />
          <FormField type="date" name="check_out_date" id="sf-out-date" label="Check-Out Date" required value={values.check_out_date} onChange={(value) => set({ check_out_date: value })} error={errors.check_out_date} />
          <FormField type="time" name="check_out_time" id="sf-out-time" label="Check-Out" required value={values.check_out_time} onChange={(value) => set({ check_out_time: value })} error={errors.check_out_time} />
          {target.mode === 'create' && (
            <FormField type="textarea" name="notes" id="sf-notes" label="Notes" rows={2} maxLength={500} className="sm:col-span-2" value={values.notes} onChange={(value) => set({ notes: value })} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
