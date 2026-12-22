import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { usePermission } from '@/hooks/auth/usePermission';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { useTasks } from '@/hooks/queries/project/useTasks';
import { useTimesheetMutations } from '@/hooks/queries/project/useTimesheets';
import { timesheetSchema, type TimesheetValues } from '../schemas/timesheet.schema';
import type { Timesheet } from '../types/timesheet.types';

export type TimesheetFormTarget = { mode: 'create' } | { mode: 'edit'; timesheet: Timesheet } | null;

const today = () => new Date().toISOString().slice(0, 10);
const empty = (): TimesheetValues => ({ task_id: '', date: today(), hours: '', note: '' });
const valuesOf = (timesheet: Timesheet): TimesheetValues => ({
  task_id: String(timesheet.task_id), date: timesheet.date, hours: String(timesheet.hours), note: timesheet.note ?? '',
});

/** Opens or edits a timesheet entry. The task is fixed once chosen: it cannot be changed afterwards. */
export function TimesheetFormDialog({ target, onClose }: { target: TimesheetFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.timesheet.id : 'create'} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<TimesheetFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.timesheet : null;
  const { control, handleSubmit, setError, clearDraft } = useDraftForm<TimesheetValues>({
    defaultValues: editing ? valuesOf(editing) : empty(),
    resolver: zodResolver(timesheetSchema(!editing)),
  }, { key: editing ? null : 'create-timesheet' });

  const mutations = useTimesheetMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  // Only the viewer's own tasks, whatever their role: nobody logs time on someone else's task.
  const { employeeId } = usePermission();
  const tasks = useTasks({ assignee_id: employeeId ?? undefined, page: 1, per_page: 100 }, !editing);
  const taskOptions = (tasks.data?.data ?? []).map((task) => ({ value: String(task.id), label: `${task.project_title} — ${task.title}` }));

  const submit = handleSubmit((values) => {
    const body = { date: values.date, hours: Number(values.hours), note: values.note.trim() || null };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: () => { toast.success('Timesheet entry updated.'); onClose(); }, onError: fail });
    else mutations.create.mutate({ ...body, task_id: Number(values.task_id) }, { onSuccess: () => { toast.success('Timesheet entry logged.'); clearDraft(); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="md" title={editing ? 'Update Timesheet Entry' : 'Log Time'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        {editing ? (
          <FormField name="task_readonly" type="text" label="Task" value={`${editing.project_title} — ${editing.task_title}`} disabled className="sm:col-span-2"
            helperText="A timesheet entry's task cannot be changed." />
        ) : (
          <ControlledField control={control} name="task_id" type="select" label="Task" required options={taskOptions} className="sm:col-span-2"
            placeholder={tasks.isPending ? 'Loading tasks…' : taskOptions.length ? 'Select the task this time was spent on' : 'No task is assigned to you yet'} />
        )}
        <ControlledField control={control} name="date" type="date" label="Date" required />
        <ControlledField control={control} name="hours" type="number" label="Hours" required min={0.5} max={24} step={0.5} placeholder="e.g. 4" />
        <ControlledField control={control} name="note" type="textarea" label="Note" rows={3} maxLength={2000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
