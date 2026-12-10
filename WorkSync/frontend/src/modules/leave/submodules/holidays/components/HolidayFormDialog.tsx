import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { EmployeesField } from '@/components/common/EmployeesField';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useHoliday, useHolidayMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { fieldErrors } from '../../../shared/leave.format';
import type { Holiday, HolidayBody } from '../../../shared/leave.types';

export type HolidayFormTarget = { mode: 'create' } | { mode: 'edit'; row: Holiday } | null;

interface Values {
  name: string; start_date: string; end_date: string; is_recurring: boolean; is_for_all: boolean; company_id: string; description: string;
  department_ids: string[]; job_position_ids: string[]; employee_ids: string[];
}
const EMPTY: Values = { name: '', start_date: '', end_date: '', is_recurring: false, is_for_all: true, company_id: '', description: '', department_ids: [], job_position_ids: [], employee_ids: [] };
const asIds = (values: string[]) => values.map(Number);

function validate(values: Values): Record<string, string> {
  const problems: Record<string, string> = {};
  if (!values.name.trim()) problems.name = 'Name is required';
  if (!values.start_date) problems.start_date = 'Start date is required';
  if (!values.end_date) problems.end_date = 'End date is required';
  else if (values.start_date && values.end_date < values.start_date) problems.end_date = 'End date cannot be before the start date';
  if (!values.is_for_all && !values.department_ids.length && !values.job_position_ids.length && !values.employee_ids.length) problems.department_ids = 'Choose at least one department, job position or employee';
  return problems;
}

/** Create and edit a public holiday: for everyone, or only chosen departments, job positions and employees. The audience is read when editing. */
export function HolidayFormDialog({ target, onClose }: { target: HolidayFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useHolidayMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const detail = useHoliday(editing?.id ?? null);
  const { data: lookups } = useEmployeeLookups();
  const employees = usePickerEmployees(target ? P.holiday.edit : undefined);

  useEffect(() => {
    if (!target) return;
    setErrors({});
    if (target.mode === 'create') setValues(EMPTY);
  }, [target]);
  useEffect(() => {
    const holiday = detail.data;
    if (!target || target.mode !== 'edit' || !holiday || holiday.id !== target.row.id) return;
    setValues({
      name: holiday.name, start_date: holiday.start_date, end_date: holiday.end_date, is_recurring: holiday.is_recurring, is_for_all: holiday.is_for_all,
      company_id: holiday.company_id ? String(holiday.company_id) : '', description: holiday.description ?? '', department_ids: holiday.department_ids.map(String),
      job_position_ids: holiday.job_position_ids.map(String), employee_ids: holiday.employee_ids.map(String),
    });
  }, [target, detail.data]);

  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));
  const loading = !!editing && detail.data?.id !== editing.id;

  const submit = () => {
    const problems = validate(values);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const body: HolidayBody = {
      name: values.name.trim(), start_date: values.start_date, end_date: values.end_date, is_recurring: values.is_recurring, is_for_all: values.is_for_all,
      company_id: values.company_id ? Number(values.company_id) : null, description: values.description.trim() || null,
      department_ids: asIds(values.department_ids), job_position_ids: asIds(values.job_position_ids), employee_ids: asIds(values.employee_ids),
    };
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => { setErrors(fieldErrors(error)); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Holiday updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Holiday created.'), onError: fail });
  };

  const options = (list: { id: number; name: string }[] | undefined) => (list ?? []).map((item) => ({ label: item.name, value: String(item.id) }));
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Holiday' : 'Create Holiday'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy || loading} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <FormField type="text" name="name" id="hd-name" label="Holiday" required maxLength={150} className="sm:col-span-2" value={values.name} error={errors.name} onChange={(value) => set({ name: value })} />
          <FormField type="date" name="start_date" id="hd-start" label="Start Date" required value={values.start_date} error={errors.start_date} onChange={(value) => set({ start_date: value, end_date: values.end_date || value })} />
          <FormField type="date" name="end_date" id="hd-end" label="End Date" required min={values.start_date || undefined} value={values.end_date} error={errors.end_date} onChange={(value) => set({ end_date: value })} />
          <FormField type="select" name="company_id" id="hd-company" label="Company" placeholder="All companies" options={options(lookups?.companies)} value={values.company_id} error={errors.company_id}
            onChange={(value) => set({ company_id: value })} />
          <FormField type="switch" name="is_recurring" id="hd-recurring" label="Repeats every year" value={values.is_recurring} onChange={(value) => set({ is_recurring: value })} />
          <FormField type="switch" name="is_for_all" id="hd-all" label="Available for everyone" className="sm:col-span-2" value={values.is_for_all} onChange={(value) => set({ is_for_all: value })} />
          {!values.is_for_all && (
            <>
              <FormField type="multiselect" name="department_ids" id="hd-departments" label="Departments" options={options(lookups?.departments)} value={values.department_ids} error={errors.department_ids}
                onChange={(value) => set({ department_ids: value })} />
              <FormField type="multiselect" name="job_position_ids" id="hd-positions" label="Job Positions" options={options(lookups?.jobPositions)} value={values.job_position_ids} error={errors.job_position_ids}
                onChange={(value) => set({ job_position_ids: value })} />
              <EmployeesField id="hd-employees" className="sm:col-span-2" employees={employees} value={values.employee_ids} error={errors.employee_ids} onChange={(ids) => set({ employee_ids: ids })} />
            </>
          )}
          <FormField type="textarea" name="description" id="hd-description" label="Description" rows={3} maxLength={500} className="sm:col-span-2" value={values.description} error={errors.description}
            onChange={(value) => set({ description: value })} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
