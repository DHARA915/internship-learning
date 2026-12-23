import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { usePermission } from '@/hooks/auth/usePermission';
import { useProject, useProjectMemberCandidates, useProjects } from '@/hooks/queries/project/useProjects';
import { useTaskMutations } from '@/hooks/queries/project/useTasks';
import { isProjectOpen } from '../../projects/constants/project.status';
import { TASK_PRIORITY_OPTIONS } from '../constants/task.priority';
import { TASK_STATUS_OPTIONS } from '../constants/task.status';
import { taskSchema, type TaskValues } from '../schemas/task.schema';
import type { Task } from '../types/task.types';

export type TaskFormTarget = { mode: 'create' } | { mode: 'edit'; task: Task } | null;

const today = () => new Date().toISOString().slice(0, 10);
const empty = (): TaskValues => ({ project_id: '', title: '', description: '', status: 'todo', priority: 'medium', assignee_id: '', due_date: '' });
const valuesOf = (task: Task): TaskValues => ({
  project_id: String(task.project_id), title: task.title, description: task.description ?? '', status: task.status, priority: task.priority,
  assignee_id: task.assignee_id ? String(task.assignee_id) : '', due_date: task.due_date ?? '',
});

/** Opens or edits a task inside a project. The project is fixed once chosen: it cannot be changed afterwards. Only shown to that project's own manager. */
export function TaskFormDialog({ target, onClose }: { target: TaskFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.task.id : 'create'} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<TaskFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.task : null;
  const { control, handleSubmit, setError, clearDraft } = useDraftForm<TaskValues>({
    defaultValues: editing ? valuesOf(editing) : empty(),
    resolver: zodResolver(taskSchema(!editing, editing?.due_date)),
  }, { key: editing ? null : 'create-task' });

  const mutations = useTaskMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  // A task can only be created in a project this person manages and that is not finished: the dropdown offers only those.
  const projects = useProjects({ page: 1, per_page: 100 }, !editing);
  const projectOptions = (projects.data?.data ?? []).filter((project) => project.can.edit && isProjectOpen(project)).map((project) => ({ value: String(project.id), label: project.title }));
  const chosenProjectId = useWatch({ control, name: 'project_id' });
  const projectId = editing ? editing.project_id : (chosenProjectId ? Number(chosenProjectId) : null);
  const project = useProject(projectId);
  // Every active employee, the same company-wide source the Project form's Members field uses: the real restriction is projectMemberIds
  // below, not the viewer's own create/edit scope (a reporting manager's own scope is "own", which would otherwise return just themselves).
  const employees = useProjectMemberCandidates(true);
  const { employeeId } = usePermission();
  // The assignee must be one of that project's own members (manager or plain) — never the whole company — and never the project's own
  // manager assigning the task to themselves: a task is delegated to someone else, not kept by its creator.
  const projectMemberIds = useMemo(() => new Set([...(project.data?.manager_ids ?? []), ...(project.data?.member_ids ?? [])]), [project.data]);
  const employeeOptions = employees.filter((employee) => projectMemberIds.has(employee.id) && employee.id !== employeeId).map((employee) => ({ value: String(employee.id), label: employee.name }));

  const submit = handleSubmit((values) => {
    const base = {
      title: values.title.trim(), description: values.description.trim() || null, priority: values.priority as Task['priority'],
      assignee_id: values.assignee_id ? Number(values.assignee_id) : null, due_date: values.due_date || null,
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    // Editing never sends a status: the task's own manager edits its fields, but moving its status is the assignee's job (the table's
    // status dropdown, the Board, or "Move to ..."), never this form.
    if (editing) mutations.update.mutate({ id: editing.id, body: base }, { onSuccess: () => { toast.success(`"${base.title}" updated.`); onClose(); }, onError: fail });
    else mutations.create.mutate({ ...base, status: values.status as Task['status'], project_id: Number(values.project_id) }, { onSuccess: () => { toast.success(`"${base.title}" created.`); clearDraft(); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="md" title={editing ? 'Update Task' : 'Create Task'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        {editing ? (
          <FormField name="project_readonly" type="text" label="Project" value={editing.project_title} disabled className="sm:col-span-2" helperText="A task's project cannot be changed." />
        ) : (
          <ControlledField control={control} name="project_id" type="select" label="Project" required options={projectOptions} className="sm:col-span-2"
            placeholder={projects.isPending ? 'Loading projects…' : 'Select the project (one you manage)'} helperText="Completed and cancelled projects are not listed." />
        )}
        <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Design the homepage" className="sm:col-span-2" />
        {/* Status is set only at creation (todo by default); editing never touches it — moving it afterwards is the assignee's job. */}
        {!editing && <ControlledField control={control} name="status" type="select" label="Status" required options={TASK_STATUS_OPTIONS} />}
        <ControlledField control={control} name="priority" type="select" label="Priority" required options={TASK_PRIORITY_OPTIONS} />
        <ControlledField control={control} name="assignee_id" type="select" label="Assignee" options={employeeOptions} placeholder="Unassigned"
          helperText="Only that project's own members can be assigned." />
        <ControlledField control={control} name="due_date" type="date" label="Due Date" min={today()} />
        <ControlledField control={control} name="description" type="textarea" label="Description" rows={3} maxLength={5000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
