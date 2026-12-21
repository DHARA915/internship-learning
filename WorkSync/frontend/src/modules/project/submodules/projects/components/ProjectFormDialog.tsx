import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { useProjectMemberCandidates, useProjectMutations } from '@/hooks/queries/project/useProjects';
import { PROJECT_STATUS_OPTIONS } from '../constants/project.status';
import { projectSchema, type ProjectValues } from '../schemas/project.schema';
import type { Project } from '../types/project.types';

export type ProjectFormTarget = { mode: 'create' } | { mode: 'edit'; project: Project } | null;

const today = () => new Date().toISOString().slice(0, 10);
const empty = (): ProjectValues => ({ title: '', description: '', start_date: '', end_date: '', status: 'ongoing', member_ids: [] });
const valuesOf = (project: Project): ProjectValues => ({
  title: project.title, description: project.description ?? '', start_date: project.start_date ?? '', end_date: project.end_date ?? '', status: project.status,
  member_ids: project.member_ids.map(String),
});

/**
 * Opens or edits a project: its dates, status and members. The manager is never a field here — whoever creates a project becomes its one
 * manager, fixed forever (shown read-only), and only that manager may edit the project at all; members are chosen from the whole company.
 */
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
    resolver: zodResolver(projectSchema(editing ?? undefined)),
  }, { key: editing ? null : 'create-project' });

  const mutations = useProjectMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const employees = useProjectMemberCandidates(true);
  const me = useCurrentUser();
  const managerName = editing ? (employees.find((employee) => employee.id === editing.manager_ids[0])?.name ?? 'Its manager') : (me.data?.user.fullName ?? 'You');
  // The project's manager is never also a plain member: on create, that is the viewer themselves; on edit, the project's fixed manager.
  const managerIds = new Set(editing ? editing.manager_ids : (me.data?.user.employeeId ? [me.data.user.employeeId] : []));
  const memberOptions = employees.filter((employee) => !managerIds.has(employee.id));

  const submit = handleSubmit((values) => {
    const body = {
      title: values.title.trim(), description: values.description.trim() || null, start_date: values.start_date || null, end_date: values.end_date || null,
      status: values.status as Project['status'], member_ids: values.member_ids.map(Number),
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: () => { toast.success(`"${body.title}" updated.`); onClose(); }, onError: fail });
    else mutations.create.mutate(body, { onSuccess: () => { toast.success(`"${body.title}" created.`); clearDraft(); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="md" title={editing ? 'Update Project' : 'Create Project'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Website Redesign" className="sm:col-span-2" />
        <ControlledField control={control} name="status" type="select" label="Status" required options={PROJECT_STATUS_OPTIONS} />
        <FormField name="manager_readonly" type="text" label="Manager" value={managerName} disabled
          helperText={editing ? "A project's manager is fixed and cannot be changed." : 'You become this project\'s manager.'} />
        <ControlledField control={control} name="start_date" type="date" label="Start Date" min={today()} />
        <ControlledField control={control} name="end_date" type="date" label="End Date" min={today()} />
        <Controller control={control} name="member_ids" render={({ field, fieldState }) => (
          <EmployeesField id="project-members" label="Members" className="sm:col-span-2" employees={memberOptions} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They can see this project. The project's own manager is never also listed as a plain member." />
        )} />
        <ControlledField control={control} name="description" type="textarea" label="Description" rows={3} maxLength={5000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
