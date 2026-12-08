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
  const { employeeId: employeeId, isSuperAdmin, can } = usePermission();
  const [creatingShift, setCreatingShift] = useState(false);
  const { data: options } = useShiftRequestOptions(!!target);
  const { save } = useShiftRequestMutations();
  const swap = target && target.mode !== 'create' ? !!target.row.reallocate : kind === 'allocations';
  const { values, errors, set, submit, busy, row, editing } = useRequestForm<Values, ShiftRequest>({
    target, onClose, noun: 'shift request',
    empty: () => ({ employee_id: lockedEmployee ? String(lockedEmployee) : employeeId ? String(employeeId) : '', shift_id: '', requested_date: todayIso(), requested_till: todayIso(), is_permanent: false, reallocate_to: '', description: '' }),
    fromRow: (shiftRequest, mode) => ({
      employee_id: String(shiftRequest.employee.id), shift_id: String(shiftRequest.shift_id), requested_date: shiftRequest.requested_date, requested_till: shiftRequest.requested_till ?? shiftRequest.requested_date,
      is_permanent: shiftRequest.is_permanent, reallocate_to: shiftRequest.reallocate ? String(shiftRequest.reallocate.id) : '', description: shiftRequest.description,
      ...(mode === 'duplicate' && duplicateDates(shiftRequest)),
    }),
    validate: (currentValues, isEdit) => {
      const formErrors: FormErrors<Values> = validateRequest(currentValues, isSuperAdmin, isEdit);
      if (!currentValues.shift_id) formErrors.shift_id = 'Requesting shift is required';
      if (swap && !currentValues.reallocate_to) formErrors.reallocate_to = 'Choose the employee who takes over the shift';
      return formErrors;
    },
    save: (currentValues, id) => save.mutateAsync({
      id,
      input: {
        employee_id: Number(currentValues.employee_id), shift_id: Number(currentValues.shift_id), requested_date: currentValues.requested_date,
        requested_till: currentValues.is_permanent ? null : currentValues.requested_till, is_permanent: currentValues.is_permanent,
        reallocate_to: swap && currentValues.reallocate_to ? Number(currentValues.reallocate_to) : null, description: currentValues.description.trim(),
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
    <RequestFormDialog open={!!target} title={title} busy={busy} addAnother={target?.mode === 'create'} onSubmit={(value) => void submit(value)} onClose={onClose}>
      <FormField type="select" name="employee_id" id="sr-employee" label="Employee" required placeholder="---Choose Employee---"
        options={employeeOptions} value={values.employee_id} error={errors.employee_id} disabled={!!lockedEmployee}
        onChange={(value) => set({ employee_id: value, shift_id: '', reallocate_to: '' })} />
      <FormField type="select" name="shift_id" id="sr-shift" label="Requesting Shift" required placeholder="Select option"
        options={shiftOptions} value={values.shift_id} error={errors.shift_id}
        onChange={(value) => (value === CREATE_SHIFT ? setCreatingShift(true) : set({ shift_id: value, reallocate_to: '' }))} />
      <RequestPeriodFields idPrefix="sr" values={values} errors={errors} set={set} permanent={!swap}
        afterDate={swap && (
          <FormField type="select" name="reallocate_to" id="sr-partner" label="Reallocate Employee" required
            placeholder={!values.shift_id ? 'Choose the requesting shift first'
              : partnerOptions.length ? '---Choose Employee---' : 'No colleague with the same manager works this shift'}
            options={partnerOptions} value={values.reallocate_to} error={errors.reallocate_to} onChange={(value) => set({ reallocate_to: value })} />
        )} />
      <CreateConfigItemDialog type="shifts" open={creatingShift} onClose={() => setCreatingShift(false)} onCreated={(id) => id && set({ shift_id: String(id), reallocate_to: '' })} />
    </RequestFormDialog>
  );
}
