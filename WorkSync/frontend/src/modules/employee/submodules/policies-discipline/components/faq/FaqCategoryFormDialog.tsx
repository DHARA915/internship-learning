import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useFaqMutations } from '@/hooks/queries/employee/useFaq';
import { faqCategorySchema, type FaqCategoryValues } from '../../schemas/faq.schema';
import type { FaqCategory } from '../../types/faq.types';

/** Horilla "FAQ category Create": Title and Description. `target` null = closed, 'new' = create, a category = edit. */
export function FaqCategoryFormDialog({ target, onClose }: { target: 'new' | FaqCategory | null; onClose: () => void }) {
  const editing = target && target !== 'new' ? target : null;
  const { saveCategory } = useFaqMutations();
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<FaqCategoryValues>({ resolver: zodResolver(faqCategorySchema), defaultValues: { title: '', description: '' } }, { key: target === 'new' ? 'faq-category' : null });

  useEffect(() => {
    if (target) reset(editing ? { title: editing.title, description: editing.description ?? '' } : applyDraft({ title: '', description: '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      await saveCategory.mutateAsync({ id: editing?.id, input: { title: values.title.trim(), description: values.description.trim() || null } });
      toast.success(editing ? 'FAQ category updated successfully.' : 'FAQ category created successfully.');
      if (!editing) clearDraft();
      if (another) reset({ title: '', description: '' }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the category');
    }
  })();
  const busy = saveCategory.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Edit FAQ Category' : 'FAQ category Create'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="title" type="text" label="Title" placeholder="Title" required maxLength={100} />
            <ControlledField control={control} name="description" type="textarea" label="Description" placeholder="Description" rows={4} maxLength={1000} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
