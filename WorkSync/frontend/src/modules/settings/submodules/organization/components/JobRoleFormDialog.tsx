import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import type { Option } from '@/components/common/form-field/fields/Types';
import { useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { jobRoleSchema, type JobRoleValues } from '../schemas/jobRole.schema';
import type { JobRole } from '../types/organization.types';

const empty = (jobPositionId = ''): JobRoleValues => ({ name: '', job_position_id: jobPositionId });
const valuesOf = (role: JobRole): JobRoleValues => ({ name: role.name, job_position_id: String(role.job_position_id) });

/** Settings → Organization → Job Roles: a role and its job position. "Save And Add Another" keeps the chosen job position. */
export function JobRoleFormDialog({ target, onClose, jobPositions }: { target: 'new' | JobRole | null; onClose: () => void; jobPositions: readonly Option[] }) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useOrganizationMutations('job-roles');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<JobRoleValues>({ resolver: zodResolver(jobRoleSchema), defaultValues: empty() }, { key: target === 'new' ? 'job-role' : null });

  useEffect(() => {
    if (target) reset(editing ? valuesOf(editing) : applyDraft(empty()));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    const body = { name: values.name.trim(), job_position_id: Number(values.job_position_id) };
    try {
      if (editing) await update.mutateAsync({ id: editing.id, body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Job Role updated successfully.' : 'Job Role created successfully.');
      if (!editing) clearDraft();
      // Keeps the job position, so several roles can be added to one position in a row.
      if (another) reset(empty(values.job_position_id)); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the job role', { duration: 8000 });
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Job Role' : 'Create Job Role'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Job Role" required maxLength={100} />
            <ControlledField control={control} name="job_position_id" type="select" label="Job Position" required options={jobPositions} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
