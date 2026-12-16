import { useEffect, useMemo } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useRecruitmentListMutations, type RecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { nameSchema, type NameValues } from './schemas/name.schema';
import type { NameBody, NameParams, NameRow } from './lookup.types';

interface Props {
  list: RecruitmentList<NameRow, NameBody, NameParams>;
  /** null = closed, 'new' = create, a row = edit it. */
  target: 'new' | NameRow | null;
  onClose: () => void;
  /** Singular noun with its first letter capitalised ("Source"), for the title and toasts. */
  nounTitle: string;
  plural: string;
  /** Skill zones keep a description; sources and rejection reasons are only a name. */
  withDescription?: boolean;
  /** Called with the saved row after a create (not an edit) — lets a form that opened this inline (e.g. "Create source") select it right away. */
  onCreated?: (row: NameRow) => void;
}

const empty = (withDescription?: boolean): NameValues => ({ name: '', description: withDescription ? '' : '', is_active: true });

/** Name (+ optional description) and Active switch: the form behind Sources, Rejection Reasons and Skill Zone. */
export function NameFormDialog({ list, target, onClose, nounTitle, plural, withDescription, onCreated }: Props) {
  const editing = target && target !== 'new' ? target : undefined;
  const { create, update } = useRecruitmentListMutations(list);
  const schema = useMemo(() => nameSchema(Boolean(withDescription)), [withDescription]);
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<NameValues>({ resolver: zodResolver(schema), defaultValues: empty(withDescription) }, { key: target === 'new' ? `name:${list.name}` : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, description: (withDescription ? editing.description : '') ?? '', is_active: editing.is_active } : applyDraft(empty(withDescription)));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body: NameBody = { name: values.name.trim(), is_active: values.is_active, ...(withDescription ? { description: values.description.trim() || null } : {}) };
      const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
      toast.success(`${nounTitle} "${saved.name}" ${editing ? 'updated' : 'created'}.`);
      if (!editing) { clearDraft(); onCreated?.(saved); }
      if (another) reset(empty(withDescription)); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : `Could not save the ${nounTitle.toLowerCase()}`);
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? `Update ${nounTitle}` : `Create ${nounTitle}`} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Name" required maxLength={withDescription ? 100 : 150} />
            {withDescription && <ControlledField control={control} name="description" type="textarea" label="Description" placeholder="What kind of candidates belong here" rows={3} maxLength={1000} />}
            <ControlledField control={control} name="is_active" type="switch" label="Active" help={`Inactive ${plural} are kept for the history but are not offered for new records.`} />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
