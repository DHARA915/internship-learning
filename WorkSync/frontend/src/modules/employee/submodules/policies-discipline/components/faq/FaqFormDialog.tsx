import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { usePermission, PERMISSIONS } from '@/hooks/auth/usePermission';
import { useFaqMutations, useFaqTags } from '@/hooks/queries/employee/useFaq';
import type { Faq } from '../../types/faq.types';
import { FaqTagFormDialog } from './FaqTagFormDialog';

type Errors = Partial<Record<'question' | 'answer' | 'tag_ids', string>>;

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
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!target) return;
    setQuestion(editing?.question ?? '');
    setAnswer(editing?.answer ?? '');
    setTagIds(editing?.tags.map((tag) => String(tag.id)) ?? []);
    setErrors({});
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Create Tags" opens the Create FAQ Tag dialog (Title + Color); the new tag is ticked on this FAQ.
  const [newTag, setNewTag] = useState<string | null>(null);
  const addTag = (name: string) => setNewTag(name.trim());

  const submit = async (another: boolean) => {
    const found: Errors = {};
    if (!question.trim()) found.question = 'Question is required';
    if (!answer.trim()) found.answer = 'Answer is required';
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await saveFaq.mutateAsync({
        id: editing?.id,
        input: { category_id: editing?.category_id ?? categoryId, question: question.trim(), answer: answer.trim(), tag_ids: tagIds.map(Number) },
      });
      toast.success(editing ? 'FAQ updated successfully.' : 'FAQ created successfully.');
      if (another) { setQuestion(''); setAnswer(''); setTagIds([]); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : 'Could not save the FAQ');
    }
  };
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
            <FormField type="text" name="question" label="Question" placeholder="Question" required maxLength={255}
              value={question} onChange={(value) => { setQuestion(value); setErrors((previousErrors) => ({ ...previousErrors, question: undefined })); }} error={errors.question} />
            <FormField type="textarea" name="answer" label="Answer" placeholder="Answer" required rows={5} maxLength={5000}
              value={answer} onChange={(value) => { setAnswer(value); setErrors((previousErrors) => ({ ...previousErrors, answer: undefined })); }} error={errors.answer} />
            <FormField type="multiselect" name="tag_ids" label="Tags" placeholder="Choose tags" value={tagIds} onChange={setTagIds} error={errors.tag_ids}
              options={tags.map((tag) => ({ value: String(tag.id), label: tag.name }))}
              onCreate={canAddTags ? addTag : undefined} createLabel="Create Tags" />
          </form>
          <FaqTagFormDialog target={newTag !== null ? 'new' : null} initialName={newTag ?? ''} onClose={() => setNewTag(null)}
            onSaved={(tag) => { setTagIds((ids) => [...ids, String(tag.id)]); setNewTag(null); }} />
        </DialogContent>
      )}
    </Dialog>
  );
}
