import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import type { Option } from '@/components/common/form-field/fields/Types';
import { useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { jobPositionSchema, type JobPositionValues } from '../schemas/jobPosition.schema';
import type { JobPosition } from '../types/organization.types';

const empty = (departmentId = ''): JobPositionValues => ({ name: '', department_id: departmentId });
const valuesOf = (position: JobPosition): JobPositionValues => ({ name: position.name, department_id: String(position.department_id) });

/** Settings → Organization → Job Positions: a position and its department. "Save And Add Another" keeps the chosen department. */
export function JobPositionFormDialog({ target, onClose, departments }: { target: 'new' | JobPosition | null; onClose: () => void; departments: readonly Option[] }) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useOrganizationMutations('job-positions');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<JobPositionValues>({ resolver: zodResolver(jobPositionSchema), defaultValues: empty() }, { key: target === 'new' ? 'job-position' : null });

  useEffect(() => {
    if (target) reset(editing ? valuesOf(editing) : applyDraft(empty()));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    const body = { name: values.name.trim(), department_id: Number(values.department_id) };
    try {
      if (editing) await update.mutateAsync({ id: editing.id, body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Job Position updated successfully.' : 'Job Position created successfully.');
      if (!editing) clearDraft();
      // Keeps the department, so several positions can be added to one department in a row.
      if (another) reset(empty(values.department_id)); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the job position', { duration: 8000 });
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Job Position' : 'Create Job Position'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Job Position" required maxLength={100} />
            <ControlledField control={control} name="department_id" type="select" label="Department" required options={departments} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
