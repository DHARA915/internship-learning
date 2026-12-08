import { useMemo, useState } from 'react';
import { FormField } from '@/components/common/form-field';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useShiftRequestMutations, useShiftRequestOptions } from '@/hooks/queries/employee/useShiftRequests';
import type { ShiftRequest, ShiftRequestTabKind } from '../types/shiftRequest.types';
import { duplicateDates, todayIso, useRequestForm, validateRequest, type FormErrors, type RequestFormTarget, type RequestFormValues } from '../hooks/useRequestForm';
import { RequestFormDialog, RequestPeriodFields } from './RequestFormDialog';
import { personLabel } from './personLabel';
import { CreateConfigItemDialog } from '../../configuration/components/CreateConfigItemDialog';

/** Last option of the Requesting Shift list: opens the Configuration "Create Shift" window. */
const CREATE_SHIFT = '__create__';

export type ShiftRequestFormTarget = RequestFormTarget<ShiftRequest>;
type Values = RequestFormValues & { shift_id: string; reallocate_to: string };

interface Props { target: ShiftRequestFormTarget; kind: ShiftRequestTabKind; /** A new request is for this employee (their profile). */ lockedEmployee?: number; onClose: () => void }

/**
 * Horilla "Create Shift Request" (Employee, Requesting Shift, Requested Date / Till, Description, Permanent Request) and,
 * on Shift Allocations, "Shift Swap Request" with Reallocate Employee (colleagues with the same reporting manager who work the requested shift).
 */
export function ShiftRequestFormDialog({ target, kind, lockedEmployee, onClose }: Props) {
  const { employeeId: me, isSuperAdmin, can } = usePermission();
  const [creatingShift, setCreatingShift] = useState(false);
  const { data: options } = useShiftRequestOptions(!!target);
  const { save } = useShiftRequestMutations();
  const swap = target && target.mode !== 'create' ? !!target.row.reallocate : kind === 'allocations';
  const { values, errors, set, submit, busy, row, editing } = useRequestForm<Values, ShiftRequest>({
    target, onClose, noun: 'shift request',
    empty: () => ({ employee_id: lockedEmployee ? String(lockedEmployee) : me ? String(me) : '', shift_id: '', requested_date: todayIso(), requested_till: todayIso(), is_permanent: false, reallocate_to: '', description: '' }),
    fromRow: (r, mode) => ({
      employee_id: String(r.employee.id), shift_id: String(r.shift_id), requested_date: r.requested_date, requested_till: r.requested_till ?? r.requested_date,
      is_permanent: r.is_permanent, reallocate_to: r.reallocate ? String(r.reallocate.id) : '', description: r.description,
      ...(mode === 'duplicate' && duplicateDates(r)),
    }),
    validate: (v, isEdit) => {
      const e: FormErrors<Values> = validateRequest(v, isSuperAdmin, isEdit);
      if (!v.shift_id) e.shift_id = 'Requesting shift is required';
      if (swap && !v.reallocate_to) e.reallocate_to = 'Choose the employee who takes over the shift';
      return e;
    },
    save: (v, id) => save.mutateAsync({
      id,
      input: {
        employee_id: Number(v.employee_id), shift_id: Number(v.shift_id), requested_date: v.requested_date,
        requested_till: v.is_permanent ? null : v.requested_till, is_permanent: v.is_permanent,
        reallocate_to: swap && v.reallocate_to ? Number(v.reallocate_to) : null, description: v.description.trim(),
      },
    }),
  });

  const employees = useMemo(() => {
    const list = options?.employees ?? [];
    return row && !list.some((currentList) => currentList.id === row.employee.id) ? [...list, { ...row.employee, shift_id: row.previous_shift_id }] : list;
  }, [options, row]);
  const employeeOptions = employees.map((employee) => ({ value: String(employee.id), label: personLabel(employee) }));
  const current = employees.find((employee) => String(employee.id) === values.employee_id);
  const shiftOptions = [
    ...(options?.shifts ?? []).filter((value) => value.id !== current?.shift_id).map((value) => ({ value: String(value.id), label: value.name })),
    ...(can(PERMISSIONS.configTab.shifts.create) ? [{ value: CREATE_SHIFT, label: 'Create Shift' }] : []),
  ];
  const partnerOptions = (options?.partners ?? [])
    // Same reporting manager (the server checks it too), on the requested shift.
    .filter((part) => !!current?.reporting_manager_id && part.reporting_manager_id === current.reporting_manager_id
      && String(part.shift_id) === values.shift_id && String(part.id) !== values.employee_id)
    .map((part) => ({ value: String(part.id), label: personLabel(part) }));

  const title = editing ? (swap ? 'Edit Shift Swap Request' : 'Edit Shift Request') : target?.mode === 'duplicate' ? 'Duplicate Shift Request' : swap ? 'Shift Swap Request' : 'Create Shift Request';
  return (
    <RequestFormDialog open={!!target} title={title} busy={busy} addAnother={target?.mode === 'create'} onSubmit={(a) => void submit(a)} onClose={onClose}>
      <FormField type="select" name="employee_id" id="sr-employee" label="Employee" required placeholder="---Choose Employee---"
        options={employeeOptions} value={values.employee_id} error={errors.employee_id} disabled={!!lockedEmployee}
        onChange={(v) => set({ employee_id: v, shift_id: '', reallocate_to: '' })} />
      <FormField type="select" name="shift_id" id="sr-shift" label="Requesting Shift" required placeholder="Select option"
        options={shiftOptions} value={values.shift_id} error={errors.shift_id}
        onChange={(v) => (v === CREATE_SHIFT ? setCreatingShift(true) : set({ shift_id: v, reallocate_to: '' }))} />
      <RequestPeriodFields idPrefix="sr" values={values} errors={errors} set={set} permanent={!swap}
        afterDate={swap && (
          <FormField type="select" name="reallocate_to" id="sr-partner" label="Reallocate Employee" required
            placeholder={!values.shift_id ? 'Choose the requesting shift first'
              : partnerOptions.length ? '---Choose Employee---' : 'No colleague with the same manager works this shift'}
            options={partnerOptions} value={values.reallocate_to} error={errors.reallocate_to} onChange={(v) => set({ reallocate_to: v })} />
        )} />
      <CreateConfigItemDialog type="shifts" open={creatingShift} onClose={() => setCreatingShift(false)} onCreated={(id) => id && set({ shift_id: String(id), reallocate_to: '' })} />
    </RequestFormDialog>
  );
}
