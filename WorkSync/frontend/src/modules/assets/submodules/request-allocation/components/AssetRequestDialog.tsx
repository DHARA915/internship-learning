import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useAskableCategories, useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { requestSchema, type RequestValues } from '../schemas/requestAllocation.schema';
import type { MyAsset } from '../types/requestAllocation.types';

export type AssetRequestTarget = { mode: 'ask' } | { mode: 'edit'; row: MyAsset } | null;

/** Ask for a kind of asset (its category) and say what for, or change a request that is still waiting. HR chooses the asset and the item when approving. */
export function AssetRequestDialog({ target, onClose }: { target: AssetRequestTarget; onClose: () => void }) {
  const mutations = useRequestAllocationMutations();
  const askable = useAskableCategories(!!target);
  const busy = mutations.ask.isPending || mutations.change.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<RequestValues>({ defaultValues: { category_id: '', description: '' }, resolver: zodResolver(requestSchema) }, { key: target && !editing ? 'asset-request' : null });

  useEffect(() => { if (target) reset(target.mode === 'edit' ? { category_id: String(target.row.category_id), description: target.row.description } : applyDraft({ category_id: '', description: '' })); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!target) return null;

  const options = (askable.data ?? []).map((category) => ({ value: String(category.id), label: `${category.name} (${category.available} available)` }));
  // The category being edited may have run out since: keep it in the list so the form still shows what was asked for.
  if (editing && !options.some((option) => option.value === String(editing.category_id))) options.unshift({ value: String(editing.category_id), label: editing.category_name });

  const submit = handleSubmit((values) => {
    const body = { category_id: Number(values.category_id), description: values.description.trim() };
    const done = (message: string) => ({ onSuccess: () => { toast.success(message); if (!editing) clearDraft(); onClose(); }, onError: (error: Error) => { setServerErrors(error, setError); toast.error(error.message); } });
    if (editing) mutations.change.mutate({ id: editing.id, body }, done('Asset request updated.'));
    else mutations.ask.mutate(body, done('Asset request sent. HR will choose the asset and the item.'));
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Asset Request' : 'Request an Asset'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : editing ? 'Save' : 'Request'}</Button>
        </>
      )}>
        <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="category_id" type="select" id="ar-category" label="Asset Category" required placeholder={askable.isPending ? 'Loading categories…' : 'Choose a category'} options={options} />
          <ControlledField control={control} name="description" type="textarea" id="ar-description" label="Description" required rows={3} maxLength={1000} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
