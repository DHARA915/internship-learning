import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { useProjects } from '@/hooks/queries/project/useProjects';
import { useMilestoneMutations } from '@/hooks/queries/project/useMilestones';
import { MILESTONE_STATUS_OPTIONS } from '../constants/milestone.status';
import { milestoneSchema, type MilestoneValues } from '../schemas/milestone.schema';
import type { Milestone } from '../types/milestone.types';

export type MilestoneFormTarget = { mode: 'create' } | { mode: 'edit'; milestone: Milestone } | null;

const today = () => new Date().toISOString().slice(0, 10);
const empty = (): MilestoneValues => ({ project_id: '', title: '', description: '', due_date: '', status: 'pending' });
const valuesOf = (milestone: Milestone): MilestoneValues => ({
  project_id: String(milestone.project_id), title: milestone.title, description: milestone.description ?? '', due_date: milestone.due_date ?? '', status: milestone.status,
});

/** Opens or edits a milestone inside a project. The project is fixed once chosen: it cannot be changed afterwards. */
export function MilestoneFormDialog({ target, onClose }: { target: MilestoneFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.milestone.id : 'create'} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<MilestoneFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.milestone : null;
  const { control, handleSubmit, setError, clearDraft } = useDraftForm<MilestoneValues>({
    defaultValues: editing ? valuesOf(editing) : empty(),
    resolver: zodResolver(milestoneSchema(!editing, editing?.due_date)),
  }, { key: editing ? null : 'create-milestone' });

  const mutations = useMilestoneMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  // A milestone can only be created in a project this person manages: the dropdown offers only those.
  const projects = useProjects({ page: 1, per_page: 100 }, !editing);
  const projectOptions = (projects.data?.data ?? []).filter((project) => project.can.edit).map((project) => ({ value: String(project.id), label: project.title }));

  const submit = handleSubmit((values) => {
    const body = { title: values.title.trim(), description: values.description.trim() || null, due_date: values.due_date || null, status: values.status as Milestone['status'] };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: () => { toast.success(`"${body.title}" updated.`); onClose(); }, onError: fail });
    else mutations.create.mutate({ ...body, project_id: Number(values.project_id) }, { onSuccess: () => { toast.success(`"${body.title}" created.`); clearDraft(); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="md" title={editing ? 'Update Milestone' : 'Create Milestone'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        {editing ? (
          <FormField name="project_readonly" type="text" label="Project" value={editing.project_title} disabled className="sm:col-span-2" helperText="A milestone's project cannot be changed." />
        ) : (
          <ControlledField control={control} name="project_id" type="select" label="Project" required options={projectOptions} className="sm:col-span-2"
            placeholder={projects.isPending ? 'Loading projects…' : 'Select the project (one you manage)'} />
        )}
        <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Beta release" className="sm:col-span-2" />
        <ControlledField control={control} name="due_date" type="date" label="Due Date" min={today()} />
        <ControlledField control={control} name="status" type="select" label="Status" required options={MILESTONE_STATUS_OPTIONS} />
        <ControlledField control={control} name="description" type="textarea" label="Description" rows={3} maxLength={5000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
