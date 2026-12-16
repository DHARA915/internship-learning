import { useEffect } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { EmployeesField } from '@/components/common/EmployeesField';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useHoliday, useHolidayMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { holidaySchema, type HolidayValues } from '../schemas/holiday.schema';
import type { Holiday, HolidayBody, HolidayDetail } from '../types/holiday.types';

export type HolidayFormTarget = { mode: 'create' } | { mode: 'edit'; row: Holiday } | null;

const EMPTY: HolidayValues = { name: '', start_date: '', end_date: '', is_recurring: false, is_for_all: true, company_id: '', description: '', department_ids: [], job_position_ids: [], employee_ids: [] };
const asIds = (values: string[]) => values.map(Number);
const valuesOf = (holiday: HolidayDetail): HolidayValues => ({
  name: holiday.name, start_date: holiday.start_date, end_date: holiday.end_date, is_recurring: holiday.is_recurring, is_for_all: holiday.is_for_all,
  company_id: holiday.company_id ? String(holiday.company_id) : '', description: holiday.description ?? '', department_ids: holiday.department_ids.map(String),
  job_position_ids: holiday.job_position_ids.map(String), employee_ids: holiday.employee_ids.map(String),
});

/** Create and edit a public holiday: for everyone, or only chosen departments, job positions and employees. The audience is read when editing. */
export function HolidayFormDialog({ target, onClose }: { target: HolidayFormTarget; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, setValue, getValues, applyDraft, clearDraft } = useDraftForm<HolidayValues>({ resolver: zodResolver(holidaySchema), defaultValues: EMPTY }, { key: target?.mode === 'create' ? 'holiday' : null });
  const startDate = useWatch({ control, name: 'start_date' });
  const isForAll = useWatch({ control, name: 'is_for_all' });
  const mutations = useHolidayMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const detail = useHoliday(editing?.id ?? null);
  const { data: lookups } = useEmployeeLookups();
  const employees = usePickerEmployees(target ? P.holiday.edit : undefined);

  useEffect(() => { if (target?.mode === 'create') reset(applyDraft(EMPTY)); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const holiday = detail.data;
    if (!target || target.mode !== 'edit' || !holiday || holiday.id !== target.row.id) return;
    reset(valuesOf(holiday));
  }, [target, detail.data, reset]);

  if (!target) return null;
  const loading = !!editing && detail.data?.id !== editing.id;

  const submit = handleSubmit((values) => {
    const body: HolidayBody = {
      name: values.name.trim(), start_date: values.start_date, end_date: values.end_date, is_recurring: values.is_recurring, is_for_all: values.is_for_all,
      company_id: values.company_id ? Number(values.company_id) : null, description: values.description.trim() || null,
      department_ids: asIds(values.department_ids), job_position_ids: asIds(values.job_position_ids), employee_ids: asIds(values.employee_ids),
    };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Holiday updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Holiday created.'), onError: fail });
  });

  const options = (list: { id: number; name: string }[] | undefined) => (list ?? []).map((item) => ({ label: item.name, value: String(item.id) }));
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Holiday' : 'Create Holiday'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy || loading} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="name" type="text" id="hd-name" label="Holiday" required maxLength={150} className="sm:col-span-2" />
          <ControlledField control={control} name="start_date" type="date" id="hd-start" label="Start Date" required onValueChange={(value) => { if (!getValues('end_date')) setValue('end_date', value, { shouldValidate: true }); }} />
          <ControlledField control={control} name="end_date" type="date" id="hd-end" label="End Date" required min={startDate || undefined} />
          <ControlledField control={control} name="company_id" type="select" id="hd-company" label="Company" placeholder="All companies" options={options(lookups?.companies)} />
          <ControlledField control={control} name="is_recurring" type="switch" id="hd-recurring" label="Repeats every year" />
          <ControlledField control={control} name="is_for_all" type="switch" id="hd-all" label="Available for everyone" className="sm:col-span-2" />
          {!isForAll && (
            <>
              <ControlledField control={control} name="department_ids" type="multiselect" id="hd-departments" label="Departments" options={options(lookups?.departments)} />
              <ControlledField control={control} name="job_position_ids" type="multiselect" id="hd-positions" label="Job Positions" options={options(lookups?.jobPositions)} />
              <Controller control={control} name="employee_ids" render={({ field, fieldState }) => (
                <EmployeesField id="hd-employees" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange} />
              )} />
            </>
          )}
          <ControlledField control={control} name="description" type="textarea" id="hd-description" label="Description" rows={3} maxLength={500} className="sm:col-span-2" />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
