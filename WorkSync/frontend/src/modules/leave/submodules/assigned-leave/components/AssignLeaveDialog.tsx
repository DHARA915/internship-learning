import { useEffect, useRef } from 'react';
import { Controller, useWatch, type Resolver } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useAssignedLeaveMutations } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { formatDays } from '../../../shared/leave.format';
import { assignLeaveSchema, type AssignLeaveRules, type AssignLeaveValues } from '../schemas/assignLeave.schema';
import type { LeaveBalance } from '../../leave-balance/types/leaveBalance.types';
import type { LeaveType } from '../../leave-types/types/leaveType.types';

export type AssignLeaveTarget = { mode: 'assign' } | { mode: 'edit'; row: LeaveBalance } | null;

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = (): AssignLeaveValues => ({ employee_ids: [], leave_type_id: '', days: '', carryforward_days: '0', assigned_date: today(), note: '' });
/** What a leave type allows as carried-forward days: nothing when it carries none over, else up to its limit. Mirrors the server's check. */
const carryLimit = (leaveType: Pick<LeaveType, 'carryforward' | 'carryforward_max'> | undefined) => (leaveType?.carryforward === 'none' ? 0 : (leaveType?.carryforward_max ?? 366));

/** Assign leave (one or many employees) and change one balance: one form, two modes. The server checks every rule again and names who already has the leave type. */
export function AssignLeaveDialog({ target, onClose }: { target: AssignLeaveTarget; onClose: () => void }) {
  const mutations = useAssignedLeaveMutations();
  const busy = mutations.assign.isPending || mutations.adjust.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const employees = usePickerEmployees(target?.mode === 'assign' ? P.assignedLeave.create : undefined);
  // Only a type with a yearly limit has a balance (the server refuses the others), and an archived one is not offered. Editing reads the type too: its carry-forward rule.
  const leaveTypes = useLeaveTypes({}, !!target);

  // The rules depend on the chosen leave type, so the resolver reads the latest ones when the form is validated.
  const rules = useRef<AssignLeaveRules>({ editing: false, typeName: undefined, carriesNothing: false, carryMax: 366, currentCarry: undefined });
  const resolver: Resolver<AssignLeaveValues> = (values, context, options) => zodResolver(assignLeaveSchema(rules.current))(values, context, options);
  const { control, handleSubmit, reset, setError, setValue, applyDraft, clearDraft } = useDraftForm<AssignLeaveValues>({ defaultValues: EMPTY(), resolver }, { key: target?.mode === 'assign' ? 'assign-leave' : null });
  const chosenTypeId = useWatch({ control, name: 'leave_type_id' });
  const chosen = (leaveTypes.data ?? []).find((leaveType) => String(leaveType.id) === (editing ? String(editing.leave_type.id) : chosenTypeId));
  const carryMax = carryLimit(chosen);
  useEffect(() => {
    rules.current = { editing: !!editing, typeName: chosen?.name, carriesNothing: chosen?.carryforward === 'none', carryMax, currentCarry: editing?.carryforward_days };
  }, [editing, chosen?.name, chosen?.carryforward, carryMax]);

  useEffect(() => {
    if (!target) return;
    reset(target.mode === 'edit'
      ? { employee_ids: [String(target.row.employee.id)], leave_type_id: String(target.row.leave_type.id), days: String(target.row.assigned_days), carryforward_days: String(target.row.carryforward_days), assigned_date: target.row.assigned_date, note: '' }
      : applyDraft(EMPTY()));
  }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;
  const types = (leaveTypes.data ?? []).filter((leaveType) => leaveType.total_days > 0 && leaveType.is_active);
  const carryHelp = !chosen ? 'Days brought over from the last cycle.'
    : chosen.carryforward === 'none' ? `${chosen.name} does not carry days forward.`
      : `Up to ${formatDays(carryMax)} can carry forward${chosen.carryforward === 'carry_expire' && chosen.carryforward_expire_months ? `, expiring after ${chosen.carryforward_expire_months} months` : ''}.`;

  const submit = handleSubmit((values) => {
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) {
      mutations.adjust.mutate({ id: editing.id, body: { assigned_days: Number(values.days), carryforward_days: Number(values.carryforward_days), assigned_date: values.assigned_date, note: values.note.trim() || null } },
        { onSuccess: done('Leave balance updated.'), onError: fail });
    } else {
      mutations.assign.mutate({ employee_ids: values.employee_ids.map(Number), leave_type_id: Number(values.leave_type_id), days: Number(values.days), carryforward_days: Number(values.carryforward_days), assigned_date: values.assigned_date },
        { onSuccess: (result) => done(result.created > 1 ? `Leave assigned to ${result.created} employees.` : 'Leave assigned.')(), onError: fail });
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Leave Balance' : 'Assign Leave'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          {editing ? (
            <p className="text-sm sm:col-span-2"><span className="font-medium">{editing.employee.name}</span> · {editing.leave_type.name}
              <span className="text-text-soft"> ({formatDays(editing.used_days)} already taken, so the total cannot go below that)</span></p>
          ) : (
            <>
              <Controller control={control} name="employee_ids" render={({ field, fieldState }) => (
                <EmployeesField id="al-employees" required className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange} />
              )} />
              <ControlledField control={control} name="leave_type_id" type="select" id="al-type" label="Leave Type" required placeholder="Choose leave type" className="sm:col-span-2"
                options={types.map((leaveType) => ({ value: String(leaveType.id), label: `${leaveType.name} (${formatDays(leaveType.total_days)} per year)` }))}
                onValueChange={(value) => { setValue('days', String(types.find((leaveType) => String(leaveType.id) === value)?.total_days ?? ''), { shouldValidate: true }); setValue('carryforward_days', '0', { shouldValidate: true }); }} />
            </>
          )}
          <ControlledField control={control} name="days" type="number" id="al-days" label="Days" required min={editing ? 0 : 0.5} max={366} step={0.5} helperText="Whole or half days." />
          <ControlledField control={control} name="carryforward_days" type="number" id="al-carry" label="Carry Forward Days" min={0} max={carryMax} step={0.5} disabled={chosen?.carryforward === 'none'} helperText={carryHelp} />
          <ControlledField control={control} name="assigned_date" type="date" id="al-date" label="Assigned Date" required />
          {editing && <ControlledField control={control} name="note" type="text" id="al-note" label="Reason" maxLength={200} placeholder="Shown in the history" />}
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
