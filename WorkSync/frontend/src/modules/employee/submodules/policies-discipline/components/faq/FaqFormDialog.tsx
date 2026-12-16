import { useEffect, useState } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { usePermission, PERMISSIONS } from '@/hooks/auth/usePermission';
import { useFaqMutations, useFaqTags } from '@/hooks/queries/employee/useFaq';
import { faqSchema, type FaqValues } from '../../schemas/faq.schema';
import type { Faq } from '../../types/faq.types';
import { FaqTagFormDialog } from './FaqTagFormDialog';

interface Props {
  /** null = closed, 'new' = create in `categoryId`, an FAQ = edit. */
  target: 'new' | Faq | null;
  categoryId: number;
  onClose: () => void;
}

/** Horilla "FAQ Create": Question, Answer and Tags (new tags can be created from the list). */
export function FaqFormDialog({ target, categoryId, onClose }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { can } = usePermission();
  const { data: tags = [] } = useFaqTags();
  const { saveFaq } = useFaqMutations();
  const { control, handleSubmit, reset, setError, getValues, setValue, applyDraft, clearDraft } = useDraftForm<FaqValues>({ resolver: zodResolver(faqSchema), defaultValues: { question: '', answer: '', tag_ids: [] } }, { key: target === 'new' ? `faq:${categoryId}` : null });

  useEffect(() => {
    if (target) reset(editing ? { question: editing.question, answer: editing.answer, tag_ids: editing.tags.map((tag) => String(tag.id)) } : applyDraft({ question: '', answer: '', tag_ids: [] }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Create Tags" opens the Create FAQ Tag dialog (Title + Color); the new tag is ticked on this FAQ.
  const [newTag, setNewTag] = useState<string | null>(null);
  const addTag = (name: string) => setNewTag(name.trim());

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      await saveFaq.mutateAsync({
        id: editing?.id,
        input: { category_id: editing?.category_id ?? categoryId, question: values.question.trim(), answer: values.answer.trim(), tag_ids: values.tag_ids.map(Number) },
      });
      toast.success(editing ? 'FAQ updated successfully.' : 'FAQ created successfully.');
      if (!editing) clearDraft();
      if (another) reset({ question: '', answer: '', tag_ids: [] }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the FAQ');
    }
  })();
  const busy = saveFaq.isPending;
  const canAddTags = can(PERMISSIONS.faq.create) || can(PERMISSIONS.faq.edit);

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Edit FAQ' : 'FAQ Create'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="question" type="text" label="Question" placeholder="Question" required maxLength={255} />
            <ControlledField control={control} name="answer" type="textarea" label="Answer" placeholder="Answer" required rows={5} maxLength={5000} />
            <ControlledField control={control} name="tag_ids" type="multiselect" label="Tags" placeholder="Choose tags" options={tags.map((tag) => ({ value: String(tag.id), label: tag.name }))}
              onCreate={canAddTags ? addTag : undefined} createLabel="Create Tags" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
          <FaqTagFormDialog target={newTag !== null ? 'new' : null} initialName={newTag ?? ''} onClose={() => setNewTag(null)}
            onSaved={(tag) => { setValue('tag_ids', [...getValues('tag_ids'), String(tag.id)]); setNewTag(null); }} />
        </DialogContent>
      )}
    </Dialog>
  );
}
