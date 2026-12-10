import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useLeaveTypes, useRestrictedPeriodMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { fieldErrors } from '../../../shared/leave.format';
import type { RestrictedPeriod, RestrictedPeriodBody } from '../types/restrictedPeriod.types';

export type RestrictedPeriodFormTarget = { mode: 'create' } | { mode: 'edit'; row: RestrictedPeriod } | null;
interface Values { title: string; start_date: string; end_date: string; description: string; department_ids: string[]; job_position_ids: string[]; allowed_leave_type_ids: string[] }
const EMPTY: Values = { title: '', start_date: '', end_date: '', description: '', department_ids: [], job_position_ids: [], allowed_leave_type_ids: [] };
const asIds = (values: string[]) => values.map(Number);

function validate(values: Values): Record<string, string> {
  const problems: Record<string, string> = {};
  if (!values.title.trim()) problems.title = 'Title is required';
  if (!values.start_date) problems.start_date = 'Start date is required';
  if (!values.end_date) problems.end_date = 'End date is required';
  else if (values.start_date && values.end_date < values.start_date) problems.end_date = 'End date cannot be before the start date';
  return problems;
}

/** Create and edit a restricted leave period. No department and no job position chosen = everyone; the allowed leave types can still be taken. */
export function RestrictedPeriodFormDialog({ target, onClose }: { target: RestrictedPeriodFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useRestrictedPeriodMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const { data: lookups } = useEmployeeLookups();
  const leaveTypes = useLeaveTypes({ is_active: 'true' }, !!target);

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setValues(target.mode === 'edit' ? {
      title: target.row.title, start_date: target.row.start_date, end_date: target.row.end_date, description: target.row.description ?? '',
      department_ids: target.row.department_ids.map(String), job_position_ids: target.row.job_position_ids.map(String), allowed_leave_type_ids: target.row.allowed_leave_type_ids.map(String),
    } : EMPTY);
  }, [target]);

  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));
  const options = (list: { id: number; name: string }[] | undefined) => (list ?? []).map((item) => ({ label: item.name, value: String(item.id) }));

  const submit = () => {
    const problems = validate(values);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const body: RestrictedPeriodBody = {
      title: values.title.trim(), start_date: values.start_date, end_date: values.end_date, description: values.description.trim() || null,
      department_ids: asIds(values.department_ids), job_position_ids: asIds(values.job_position_ids), allowed_leave_type_ids: asIds(values.allowed_leave_type_ids),
    };
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => { setErrors(fieldErrors(error)); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Restricted leave period updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Restricted leave period created.'), onError: fail });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Restricted Leave Period' : 'Create Restricted Leave Period'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <FormField type="text" name="title" id="rp-title" label="Title" required maxLength={150} className="sm:col-span-2" value={values.title} error={errors.title} onChange={(value) => set({ title: value })} />
          <FormField type="date" name="start_date" id="rp-start" label="Start Date" required value={values.start_date} error={errors.start_date} onChange={(value) => set({ start_date: value, end_date: values.end_date || value })} />
          <FormField type="date" name="end_date" id="rp-end" label="End Date" required min={values.start_date || undefined} value={values.end_date} error={errors.end_date} onChange={(value) => set({ end_date: value })} />
          <FormField type="multiselect" name="department_ids" id="rp-departments" label="Departments" placeholder="All departments" options={options(lookups?.departments)} value={values.department_ids} error={errors.department_ids}
            onChange={(value) => set({ department_ids: value })} />
          <FormField type="multiselect" name="job_position_ids" id="rp-positions" label="Job Positions" placeholder="All job positions" options={options(lookups?.jobPositions)} value={values.job_position_ids} error={errors.job_position_ids}
            onChange={(value) => set({ job_position_ids: value })} />
          <FormField type="multiselect" name="allowed_leave_type_ids" id="rp-allowed" label="Leave Types Still Allowed" placeholder="None" className="sm:col-span-2" options={options(leaveTypes.data)}
            value={values.allowed_leave_type_ids} error={errors.allowed_leave_type_ids} helperText="For example sick leave can still be taken during the period." onChange={(value) => set({ allowed_leave_type_ids: value })} />
          <FormField type="textarea" name="description" id="rp-description" label="Description" rows={3} maxLength={500} className="sm:col-span-2" value={values.description} error={errors.description}
            onChange={(value) => set({ description: value })} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
