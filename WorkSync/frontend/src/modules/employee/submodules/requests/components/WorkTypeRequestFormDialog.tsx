import { useMemo, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { ControlledField } from '@/components/common/form-field';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useWorkTypeRequestMutations, useWorkTypeRequestOptions } from '@/hooks/queries/employee/useWorkTypeRequests';
import type { WorkTypeRequest } from '../types/workTypeRequest.types';
import { duplicateDates, todayIso, useRequestForm, type RequestFormTarget } from '../hooks/useRequestForm';
import { workTypeRequestSchema, type WorkTypeRequestValues } from '../schemas/request.schema';
import { RequestFormDialog, RequestPeriodFields } from './RequestFormDialog';
import { personLabel } from './personLabel';
import { CreateConfigItemDialog } from '../../configuration/components/CreateConfigItemDialog';

/** Last option of the Requesting Work Type list: opens the Configuration "Create Work Type" window. */

export type WorkTypeRequestFormTarget = RequestFormTarget<WorkTypeRequest>;

/** Horilla "Work Type Request": Employee, Requesting Work Type, Requested Date / Till, Description and Permanent Request. */
export function WorkTypeRequestFormDialog({ target, lockedEmployee, onClose }: { target: WorkTypeRequestFormTarget; /** A new request is for this employee (their profile). */ lockedEmployee?: number; onClose: () => void }) {
  const { employeeId: employeeId, isSuperAdmin, can } = usePermission();
  const [creatingWorkType, setCreatingWorkType] = useState(false);
  const { data: options } = useWorkTypeRequestOptions(!!target);
  const { save } = useWorkTypeRequestMutations();
  const { form, submit, busy, row, editing } = useRequestForm<WorkTypeRequestValues, WorkTypeRequest>({
    target, onClose, noun: 'work type request', schema: workTypeRequestSchema({ superAdmin: isSuperAdmin, editing: target?.mode === 'edit' }),
    empty: () => ({ employee_id: lockedEmployee ? String(lockedEmployee) : employeeId ? String(employeeId) : '', work_type_id: '', requested_date: todayIso(), requested_till: todayIso(), is_permanent: false, description: '' }),
    fromRow: (workTypeRequest, mode) => ({
      employee_id: String(workTypeRequest.employee.id), work_type_id: String(workTypeRequest.work_type_id), requested_date: workTypeRequest.requested_date,
      requested_till: workTypeRequest.requested_till ?? workTypeRequest.requested_date, is_permanent: workTypeRequest.is_permanent, description: workTypeRequest.description,
      ...(mode === 'duplicate' && duplicateDates(workTypeRequest)),
    }),
    save: (currentValues, id) => save.mutateAsync({
      id,
      input: {
        employee_id: Number(currentValues.employee_id), work_type_id: Number(currentValues.work_type_id), requested_date: currentValues.requested_date,
        requested_till: currentValues.is_permanent ? null : currentValues.requested_till, is_permanent: currentValues.is_permanent, description: currentValues.description.trim(),
      },
    }),
  });

  // The employee being edited stays listed even when the picker no longer offers them.
  const employees = useMemo(() => {
    const list = options?.employees ?? [];
    return row && !list.some((currentList) => currentList.id === row.employee.id) ? [...list, { ...row.employee, work_type_id: row.previous_work_type_id }] : list;
  }, [options, row]);
  const employeeOptions = employees.map((employee) => ({ value: String(employee.id), label: personLabel(employee) }));
  const selectedEmployeeId = useWatch({ control: form.control, name: 'employee_id' });
  const current = employees.find((employee) => String(employee.id) === selectedEmployeeId);
  // The employee's current work type isn't offered (the server refuses it too).
  const workTypeOptions = [
    ...(options?.workTypes ?? []).filter((value) => value.id !== current?.work_type_id).map((value) => ({ value: String(value.id), label: value.name })),
  ];

  const title = editing ? 'Edit Work Type Request' : target?.mode === 'duplicate' ? 'Duplicate Work Type Request' : 'Work Type Request';
  return (
    <RequestFormDialog open={!!target} title={title} busy={busy} addAnother={target?.mode === 'create'} onSubmit={(value) => void submit(value)} onClose={onClose}>
      <ControlledField control={form.control} name="employee_id" type="select" id="wtr-employee" label="Employee" required placeholder="---Choose Employee---"
        options={employeeOptions} disabled={!!lockedEmployee} onValueChange={() => form.setValue('work_type_id', '')} />
      <ControlledField control={form.control} name="work_type_id" type="select" id="wtr-work-type" label="Requesting Work Type" required placeholder="Select option"
        options={workTypeOptions} onCreate={can(PERMISSIONS.configTab['work-types'].create) ? () => setCreatingWorkType(true) : undefined} createLabel="Create New Work Type" />
      <RequestPeriodFields idPrefix="wtr" form={form} />
      <CreateConfigItemDialog type="work-types" open={creatingWorkType} onClose={() => setCreatingWorkType(false)} onCreated={(id) => id && form.setValue('work_type_id', String(id), { shouldValidate: true })} />
    </RequestFormDialog>
  );
}
