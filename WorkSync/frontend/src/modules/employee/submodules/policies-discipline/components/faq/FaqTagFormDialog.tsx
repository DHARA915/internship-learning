import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useFaqMutations } from '@/hooks/queries/employee/useFaq';
import { faqTagSchema, type FaqTagValues } from '../../schemas/faq.schema';
import type { FaqTag } from '../../types/faq.types';

const DEFAULT_COLOR = '#000000';

interface Props {
  /** null = closed, 'new' = create, a tag = edit it. */
  target: 'new' | FaqTag | null;
  onClose: () => void;
  /** Title to start a new tag with (typed in the FAQ form's Tags list). */
  initialName?: string;
  /** Shows "Save And Add Another" when creating (Settings list; not from the FAQ form). */
  allowAddAnother?: boolean;
  /** Gets the saved tag (the FAQ form ticks a new one). */
  onSaved?: (tag: FaqTag) => void;
}

/** Horilla "Create Ticket Tag": Title and Color. Used by Settings → FAQ Tags and the FAQ form's "Create Tags". */
export function FaqTagFormDialog({ target, onClose, initialName = '', allowAddAnother, onSaved }: Props) {
  const editing = target && target !== 'new' ? target : undefined;
  const { saveTag } = useFaqMutations();
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<FaqTagValues>({ resolver: zodResolver(faqTagSchema), defaultValues: { name: '', color: DEFAULT_COLOR } }, { key: target === 'new' ? 'faq-tag' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, color: editing.color } : applyDraft({ name: initialName, color: DEFAULT_COLOR }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const tag = await saveTag.mutateAsync({ id: editing?.id, input: { name: values.name.trim(), color: values.color } });
      toast.success(editing ? 'Tag updated successfully.' : 'Tag created successfully.');
      if (!editing) clearDraft();
      onSaved?.(tag);
      if (another) reset({ name: '', color: DEFAULT_COLOR }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the tag');
    }
  })();
  const busy = saveTag.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update FAQ Tag' : 'Create FAQ Tag'} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Title" placeholder="Title" required maxLength={50} />
            <ControlledField control={control} name="color" type="color" label="Color" required inputClassName="h-9 w-20 cursor-pointer p-1" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
