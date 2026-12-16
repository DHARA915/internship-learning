import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useLeaveTypes, useRestrictedPeriodMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { restrictedPeriodSchema, type RestrictedPeriodValues } from '../schemas/restrictedPeriod.schema';
import type { RestrictedPeriod, RestrictedPeriodBody } from '../types/restrictedPeriod.types';

export type RestrictedPeriodFormTarget = { mode: 'create' } | { mode: 'edit'; row: RestrictedPeriod } | null;
const EMPTY: RestrictedPeriodValues = { title: '', start_date: '', end_date: '', description: '', department_ids: [], job_position_ids: [], allowed_leave_type_ids: [] };
const asIds = (values: string[]) => values.map(Number);
const valuesOf = (target: RestrictedPeriodFormTarget): RestrictedPeriodValues => (target?.mode === 'edit' ? {
  title: target.row.title, start_date: target.row.start_date, end_date: target.row.end_date, description: target.row.description ?? '',
  department_ids: target.row.department_ids.map(String), job_position_ids: target.row.job_position_ids.map(String), allowed_leave_type_ids: target.row.allowed_leave_type_ids.map(String),
} : EMPTY);

/** Create and edit a restricted leave period. No department and no job position chosen = everyone; the allowed leave types can still be taken. */
export function RestrictedPeriodFormDialog({ target, onClose }: { target: RestrictedPeriodFormTarget; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, setValue, getValues, applyDraft, clearDraft } = useDraftForm<RestrictedPeriodValues>({ resolver: zodResolver(restrictedPeriodSchema), defaultValues: EMPTY }, { key: target?.mode === 'create' ? 'restricted-period' : null });
  const startDate = useWatch({ control, name: 'start_date' });
  const mutations = useRestrictedPeriodMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const { data: lookups } = useEmployeeLookups();
  const leaveTypes = useLeaveTypes({ is_active: 'true' }, !!target);

  useEffect(() => { if (target) reset(target.mode === 'edit' ? valuesOf(target) : applyDraft(valuesOf(target))); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;
  const options = (list: { id: number; name: string }[] | undefined) => (list ?? []).map((item) => ({ label: item.name, value: String(item.id) }));

  const submit = handleSubmit((values) => {
    const body: RestrictedPeriodBody = {
      title: values.title.trim(), start_date: values.start_date, end_date: values.end_date, description: values.description.trim() || null,
      department_ids: asIds(values.department_ids), job_position_ids: asIds(values.job_position_ids), allowed_leave_type_ids: asIds(values.allowed_leave_type_ids),
    };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Restricted leave period updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Restricted leave period created.'), onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Restricted Leave Period' : 'Create Restricted Leave Period'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="title" type="text" id="rp-title" label="Title" required maxLength={150} className="sm:col-span-2" />
          <ControlledField control={control} name="start_date" type="date" id="rp-start" label="Start Date" required onValueChange={(value) => { if (!getValues('end_date')) setValue('end_date', value, { shouldValidate: true }); }} />
          <ControlledField control={control} name="end_date" type="date" id="rp-end" label="End Date" required min={startDate || undefined} />
          <ControlledField control={control} name="department_ids" type="multiselect" id="rp-departments" label="Departments" placeholder="All departments" options={options(lookups?.departments)} />
          <ControlledField control={control} name="job_position_ids" type="multiselect" id="rp-positions" label="Job Positions" placeholder="All job positions" options={options(lookups?.jobPositions)} />
          <ControlledField control={control} name="allowed_leave_type_ids" type="multiselect" id="rp-allowed" label="Leave Types Still Allowed" placeholder="None" className="sm:col-span-2" options={options(leaveTypes.data)}
            helperText="For example sick leave can still be taken during the period." />
          <ControlledField control={control} name="description" type="textarea" id="rp-description" label="Description" rows={3} maxLength={500} className="sm:col-span-2" />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
