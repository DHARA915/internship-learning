import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useAssignedLeaveMutations } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { fieldErrors, formatDays } from '../../../shared/leave.format';
import type { LeaveBalance } from '../../leave-balance/types/leaveBalance.types';
import type { LeaveType } from '../../leave-types/types/leaveType.types';

export type AssignLeaveTarget = { mode: 'assign' } | { mode: 'edit'; row: LeaveBalance } | null;

interface Values { employee_ids: string[]; leave_type_id: string; days: string; carryforward_days: string; assigned_date: string; note: string }
const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = (): Values => ({ employee_ids: [], leave_type_id: '', days: '', carryforward_days: '0', assigned_date: today(), note: '' });
/** What a leave type allows as carried-forward days: nothing when it carries none over, else up to its limit. Mirrors the server's check. */
const carryLimit = (leaveType: Pick<LeaveType, 'carryforward' | 'carryforward_max'> | undefined) => (leaveType?.carryforward === 'none' ? 0 : (leaveType?.carryforward_max ?? 366));
const isHalfDays = (value: string) => value.trim() !== '' && Number(value) >= 0 && Number(value) <= 366 && Number.isInteger(Number(value) * 2);

/** Assign leave (one or many employees) and change one balance: one form, two modes. The server checks every rule again and names who already has the leave type. */
export function AssignLeaveDialog({ target, onClose }: { target: AssignLeaveTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useAssignedLeaveMutations();
  const busy = mutations.assign.isPending || mutations.adjust.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const employees = usePickerEmployees(target?.mode === 'assign' ? P.assignedLeave.create : undefined);
  // Only a type with a yearly limit has a balance (the server refuses the others), and an archived one is not offered. Editing reads the type too: its carry-forward rule.
  const leaveTypes = useLeaveTypes({}, !!target);

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setValues(target.mode === 'edit'
      ? { employee_ids: [String(target.row.employee.id)], leave_type_id: String(target.row.leave_type.id), days: String(target.row.assigned_days), carryforward_days: String(target.row.carryforward_days), assigned_date: target.row.assigned_date, note: '' }
      : EMPTY());
  }, [target]);

  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));
  const types = (leaveTypes.data ?? []).filter((leaveType) => leaveType.total_days > 0 && leaveType.is_active);
  const chosen = (leaveTypes.data ?? []).find((leaveType) => String(leaveType.id) === (editing ? String(editing.leave_type.id) : values.leave_type_id));
  const carryMax = carryLimit(chosen);
  const carryHelp = !chosen ? 'Days brought over from the last cycle.'
    : chosen.carryforward === 'none' ? `${chosen.name} does not carry days forward.`
      : `Up to ${formatDays(carryMax)} can carry forward${chosen.carryforward === 'carry_expire' && chosen.carryforward_expire_months ? `, expiring after ${chosen.carryforward_expire_months} months` : ''}.`;

  const submit = () => {
    const problems: Record<string, string> = {};
    if (!editing && !values.employee_ids.length) problems.employee_ids = 'Choose at least one employee';
    if (!editing && !values.leave_type_id) problems.leave_type_id = 'Choose a leave type';
    if (!isHalfDays(values.days) || (!editing && Number(values.days) <= 0)) problems.days = 'Use whole or half days from ' + (editing ? '0' : '0.5') + ' to 366';
    if (!isHalfDays(values.carryforward_days)) problems.carryforward_days = 'Use whole or half days from 0 to 366';
    // A balance that already has more than the type now allows can still be saved unchanged (the server only checks a changed figure).
    else if (Number(values.carryforward_days) > carryMax && Number(values.carryforward_days) !== editing?.carryforward_days) {
      problems.carryforward_days = chosen?.carryforward === 'none' ? `${chosen.name} does not carry days forward, so this must be 0` : `${chosen?.name ?? 'This leave type'} carries forward at most ${formatDays(carryMax)}`;
    }
    if (!values.assigned_date) problems.assigned_date = 'Assigned date is required';
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => { setErrors(fieldErrors(error)); toast.error(error.message); };
    if (editing) {
      mutations.adjust.mutate({ id: editing.id, body: { assigned_days: Number(values.days), carryforward_days: Number(values.carryforward_days), assigned_date: values.assigned_date, note: values.note.trim() || null } },
        { onSuccess: done('Leave balance updated.'), onError: fail });
    } else {
      mutations.assign.mutate({ employee_ids: values.employee_ids.map(Number), leave_type_id: Number(values.leave_type_id), days: Number(values.days), carryforward_days: Number(values.carryforward_days), assigned_date: values.assigned_date },
        { onSuccess: (result) => done(result.created > 1 ? `Leave assigned to ${result.created} employees.` : 'Leave assigned.')(), onError: fail });
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Leave Balance' : 'Assign Leave'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {editing ? (
            <p className="text-sm sm:col-span-2"><span className="font-medium">{editing.employee.name}</span> · {editing.leave_type.name}
              <span className="text-text-soft"> ({formatDays(editing.used_days)} already taken, so the total cannot go below that)</span></p>
          ) : (
            <>
              <EmployeesField id="al-employees" required className="sm:col-span-2" employees={employees} value={values.employee_ids} error={errors.employee_ids} onChange={(ids) => set({ employee_ids: ids })} />
              <FormField type="select" name="leave_type_id" id="al-type" label="Leave Type" required placeholder="Choose leave type" className="sm:col-span-2" value={values.leave_type_id} error={errors.leave_type_id}
                options={types.map((leaveType) => ({ value: String(leaveType.id), label: `${leaveType.name} (${formatDays(leaveType.total_days)} per year)` }))}
                onChange={(value) => set({ leave_type_id: value, days: String(types.find((leaveType) => String(leaveType.id) === value)?.total_days ?? ''), carryforward_days: '0' })} />
            </>
          )}
          <FormField type="number" name="days" id="al-days" label="Days" required min={editing ? 0 : 0.5} max={366} step={0.5} value={values.days} error={errors.days} helperText="Whole or half days." onChange={(value) => set({ days: value })} />
          <FormField type="number" name="carryforward_days" id="al-carry" label="Carry Forward Days" min={0} max={carryMax} step={0.5} value={values.carryforward_days} error={errors.carryforward_days}
            disabled={chosen?.carryforward === 'none'} helperText={carryHelp} onChange={(value) => set({ carryforward_days: value })} />
          <FormField type="date" name="assigned_date" id="al-date" label="Assigned Date" required value={values.assigned_date} error={errors.assigned_date} onChange={(value) => set({ assigned_date: value })} />
          {editing && <FormField type="text" name="note" id="al-note" label="Reason" maxLength={200} placeholder="Shown in the history" value={values.note} error={errors.note} onChange={(value) => set({ note: value })} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
