import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useProjectMutations } from '@/hooks/queries/project/useProjects';
import { PROJECT_STATUS_OPTIONS } from '../constants/project.status';
import { projectSchema, type ProjectValues } from '../schemas/project.schema';
import type { Project } from '../types/project.types';

export type ProjectFormTarget = { mode: 'create' } | { mode: 'edit'; project: Project } | null;

const empty = (): ProjectValues => ({ title: '', description: '', start_date: '', end_date: '', status: 'ongoing', manager_ids: [], member_ids: [] });
const valuesOf = (project: Project): ProjectValues => ({
  title: project.title, description: project.description ?? '', start_date: project.start_date ?? '', end_date: project.end_date ?? '', status: project.status,
  manager_ids: project.manager_ids.map(String), member_ids: project.member_ids.map(String),
});

/** Opens or edits a project: its dates, status, and who is on it (managers edit the project and its members; plain members just see it). */
export function ProjectFormDialog({ target, onClose }: { target: ProjectFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.project.id : 'create'} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<ProjectFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.project : null;
  const { control, handleSubmit, setError, clearDraft } = useDraftForm<ProjectValues>({
    defaultValues: editing ? valuesOf(editing) : empty(),
    resolver: zodResolver(projectSchema),
  }, { key: editing ? null : 'create-project' });

  const mutations = useProjectMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const employees = usePickerEmployees(editing ? PERMISSIONS.project.edit : PERMISSIONS.project.create);

  const submit = handleSubmit((values) => {
    const body = {
      title: values.title.trim(), description: values.description.trim() || null, start_date: values.start_date || null, end_date: values.end_date || null,
      status: values.status as Project['status'], manager_ids: values.manager_ids.map(Number), member_ids: values.member_ids.map(Number),
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: () => { toast.success(`"${body.title}" updated.`); onClose(); }, onError: fail });
    else mutations.create.mutate(body, { onSuccess: () => { toast.success(`"${body.title}" created.`); clearDraft(); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="xl" title={editing ? 'Update Project' : 'Create Project'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Website Redesign" className="sm:col-span-2" />
        <ControlledField control={control} name="status" type="select" label="Status" required options={PROJECT_STATUS_OPTIONS} />
        <div />
        <ControlledField control={control} name="start_date" type="date" label="Start Date" />
        <ControlledField control={control} name="end_date" type="date" label="End Date" />
        <Controller control={control} name="manager_ids" render={({ field, fieldState }) => (
          <EmployeesField id="project-managers" label="Managers" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They can edit this project and its members." />
        )} />
        <Controller control={control} name="member_ids" render={({ field, fieldState }) => (
          <EmployeesField id="project-members" label="Members" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They can see this project." />
        )} />
        <ControlledField control={control} name="description" type="textarea" label="Description" rows={3} maxLength={5000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
