import { useMemo, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { ControlledField } from '@/components/common/form-field';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useShiftRequestMutations, useShiftRequestOptions } from '@/hooks/queries/employee/useShiftRequests';
import type { ShiftRequest, ShiftRequestTabKind } from '../types/shiftRequest.types';
import { duplicateDates, todayIso, useRequestForm, type RequestFormTarget } from '../hooks/useRequestForm';
import { shiftRequestSchema, type ShiftRequestValues } from '../schemas/request.schema';
import { RequestFormDialog, RequestPeriodFields } from './RequestFormDialog';
import { personLabel } from './personLabel';
import { CreateConfigItemDialog } from '../../configuration/components/CreateConfigItemDialog';

/** Last option of the Requesting Shift list: opens the Configuration "Create Shift" window. */

export type ShiftRequestFormTarget = RequestFormTarget<ShiftRequest>;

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
  const { form, submit, busy, row, editing } = useRequestForm<ShiftRequestValues, ShiftRequest>({
    target, onClose, noun: 'shift request', schema: shiftRequestSchema({ superAdmin: isSuperAdmin, editing: target?.mode === 'edit' }, swap),
    empty: () => ({ employee_id: lockedEmployee ? String(lockedEmployee) : employeeId ? String(employeeId) : '', shift_id: '', requested_date: todayIso(), requested_till: todayIso(), is_permanent: false, reallocate_to: '', description: '' }),
    fromRow: (shiftRequest, mode) => ({
      employee_id: String(shiftRequest.employee.id), shift_id: String(shiftRequest.shift_id), requested_date: shiftRequest.requested_date, requested_till: shiftRequest.requested_till ?? shiftRequest.requested_date,
      is_permanent: shiftRequest.is_permanent, reallocate_to: shiftRequest.reallocate ? String(shiftRequest.reallocate.id) : '', description: shiftRequest.description,
      ...(mode === 'duplicate' && duplicateDates(shiftRequest)),
    }),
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
  const [selectedEmployeeId, selectedShiftId] = useWatch({ control: form.control, name: ['employee_id', 'shift_id'] });
  const current = employees.find((employee) => String(employee.id) === selectedEmployeeId);
  const shiftOptions = [
    ...(options?.shifts ?? []).filter((value) => value.id !== current?.shift_id).map((value) => ({ value: String(value.id), label: value.name })),
  ];
  const partnerOptions = (options?.partners ?? [])
    // Same reporting manager (the server checks it too), on the requested shift.
    .filter((part) => !!current?.reporting_manager_id && part.reporting_manager_id === current.reporting_manager_id
      && String(part.shift_id) === selectedShiftId && String(part.id) !== selectedEmployeeId)
    .map((part) => ({ value: String(part.id), label: personLabel(part) }));

  const title = editing ? (swap ? 'Edit Shift Swap Request' : 'Edit Shift Request') : target?.mode === 'duplicate' ? 'Duplicate Shift Request' : swap ? 'Shift Swap Request' : 'Create Shift Request';
  return (
    <RequestFormDialog open={!!target} title={title} busy={busy} addAnother={target?.mode === 'create'} onSubmit={(value) => void submit(value)} onClose={onClose}>
      <ControlledField control={form.control} name="employee_id" type="select" id="sr-employee" label="Employee" required placeholder="---Choose Employee---"
        options={employeeOptions} disabled={!!lockedEmployee} onValueChange={() => { form.setValue('shift_id', ''); form.setValue('reallocate_to', ''); }} />
      <ControlledField control={form.control} name="shift_id" type="select" id="sr-shift" label="Requesting Shift" required placeholder="Select option"
        options={shiftOptions} onCreate={can(PERMISSIONS.configTab.shifts.create) ? () => setCreatingShift(true) : undefined} createLabel="Create New Shift"
        onValueChange={() => form.setValue('reallocate_to', '')} />
      <RequestPeriodFields idPrefix="sr" form={form} permanent={!swap}
        afterDate={swap && (
          <ControlledField control={form.control} name="reallocate_to" type="select" id="sr-partner" label="Reallocate Employee" required
            placeholder={!selectedShiftId ? 'Choose the requesting shift first'
              : partnerOptions.length ? '---Choose Employee---' : 'No colleague with the same manager works this shift'}
            options={partnerOptions} />
        )} />
      <CreateConfigItemDialog type="shifts" open={creatingShift} onClose={() => setCreatingShift(false)} onCreated={(id) => { if (id) { form.setValue('shift_id', String(id), { shouldValidate: true }); form.setValue('reallocate_to', ''); } }} />
    </RequestFormDialog>
  );
}
