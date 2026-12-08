import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { useFaqMutations } from '@/hooks/queries/employee/useFaq';
import type { FaqCategory } from '../../types/faq.types';

type Errors = Partial<Record<'title' | 'description', string>>;

/** Horilla "FAQ category Create": Title and Description. `target` null = closed, 'new' = create, a category = edit. */
export function FaqCategoryFormDialog({ target, onClose }: { target: 'new' | FaqCategory | null; onClose: () => void }) {
  const editing = target && target !== 'new' ? target : null;
  const { saveCategory } = useFaqMutations();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!target) return;
    setTitle(editing?.title ?? '');
    setDescription(editing?.description ?? '');
    setErrors({});
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (another: boolean) => {
    if (!title.trim()) return setErrors({ title: 'Title is required' });
    try {
      await saveCategory.mutateAsync({ id: editing?.id, input: { title: title.trim(), description: description.trim() || null } });
      toast.success(editing ? 'FAQ category updated successfully.' : 'FAQ category created successfully.');
      if (another) { setTitle(''); setDescription(''); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : 'Could not save the category');
    }
  };
  const busy = saveCategory.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Edit FAQ Category' : 'FAQ category Create'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <FormField type="text" name="title" label="Title" placeholder="Title" required maxLength={100}
              value={title} onChange={(value) => { setTitle(value); setErrors((previousErrors) => ({ ...previousErrors, title: undefined })); }} error={errors.title} />
            <FormField type="textarea" name="description" label="Description" placeholder="Description" rows={4} maxLength={1000}
              value={description} onChange={setDescription} error={errors.description} />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
