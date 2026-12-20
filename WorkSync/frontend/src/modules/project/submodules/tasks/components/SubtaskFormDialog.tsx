import { useEffect } from 'react';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useSubtaskMutations } from '@/hooks/queries/project/useTasks';
import { subtaskSchema, type SubtaskValues } from '../schemas/task.schema';

const EMPTY: SubtaskValues = { title: '' };

/** One checklist step on a task. */
export function SubtaskFormDialog({ taskId, open, onClose }: { taskId: number; open: boolean; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<SubtaskValues>({ resolver: zodResolver(subtaskSchema), defaultValues: EMPTY }, { key: open ? `subtask:${taskId}` : null });

  // Reopening brings back a subtask title that was typed but not saved.
  useEffect(() => {
    if (open) reset(applyDraft(EMPTY));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const { add } = useSubtaskMutations(taskId);

  const submit = handleSubmit(async (values) => {
    try {
      await add.mutateAsync(values.title.trim());
      toast.success('Subtask added.');
      clearDraft();
      reset(EMPTY);
      onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not add the subtask');
    }
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !add.isPending && onClose()}>
      {open && (
        <DialogContent title="Add Subtask" footer={<Button disabled={add.isPending} onClick={() => void submit()}>{add.isPending ? 'Saving…' : 'Save'}</Button>}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Wireframe the layout" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
