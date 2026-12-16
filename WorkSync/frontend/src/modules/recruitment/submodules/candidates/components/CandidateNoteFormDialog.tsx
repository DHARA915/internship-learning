import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useCandidateNoteMutations } from '@/hooks/queries/recruitment/useCandidates';
import { candidateNoteSchema, type CandidateNoteValues } from '../schemas/candidate.schema';

const EMPTY: CandidateNoteValues = { description: '' };

/** A note kept on a candidate (interview impressions, follow-ups). */
export function CandidateNoteFormDialog({ candidateId, open, onClose }: { candidateId: number; open: boolean; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<CandidateNoteValues>({ resolver: zodResolver(candidateNoteSchema), defaultValues: EMPTY }, { key: open ? `candidate-note:${candidateId}` : null });

  // Reopening brings back a note that was typed but not saved.
  useEffect(() => {
    if (open) reset(applyDraft(EMPTY));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const { add } = useCandidateNoteMutations(candidateId);

  const submit = handleSubmit(async (values) => {
    try {
      await add.mutateAsync(values.description.trim());
      toast.success('Note added.');
      clearDraft();
      reset(EMPTY);
      onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not add the note');
    }
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !add.isPending && onClose()}>
      {open && (
        <DialogContent title="Add Note" footer={<Button disabled={add.isPending} onClick={() => void submit()}>{add.isPending ? 'Saving…' : 'Save'}</Button>}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <ControlledField control={control} name="description" type="textarea" label="Note" required rows={4} maxLength={2000} placeholder="Interview impressions, follow-ups ..." />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
