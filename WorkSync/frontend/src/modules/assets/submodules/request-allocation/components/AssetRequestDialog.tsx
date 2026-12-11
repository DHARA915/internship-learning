import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useAskableAssets, useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { requestSchema, type RequestValues } from '../schemas/requestAllocation.schema';
import type { MyAsset } from '../types/requestAllocation.types';

export type AssetRequestTarget = { mode: 'ask' } | { mode: 'edit'; row: MyAsset } | null;

/** Ask for an asset, or change a request that is still waiting. Only assets with an available unit are offered. */
export function AssetRequestDialog({ target, onClose }: { target: AssetRequestTarget; onClose: () => void }) {
  const mutations = useRequestAllocationMutations();
  const askable = useAskableAssets(!!target);
  const busy = mutations.ask.isPending || mutations.change.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const { control, handleSubmit, reset, setError } = useForm<RequestValues>({ defaultValues: { asset_id: '', reason: '' }, resolver: zodResolver(requestSchema) });

  useEffect(() => { if (target) reset(target.mode === 'edit' ? { asset_id: String(target.row.asset_id), reason: target.row.reason } : { asset_id: '', reason: '' }); }, [target, reset]);
  if (!target) return null;

  const options = (askable.data ?? []).map((asset) => ({ value: String(asset.id), label: `${asset.name} (${asset.category_name}, ${asset.available} available)` }));
  // The asset being edited may have run out since: keep it in the list so the form still shows what was asked for.
  if (editing && !options.some((option) => option.value === String(editing.asset_id))) options.unshift({ value: String(editing.asset_id), label: `${editing.asset_name} (${editing.category_name})` });

  const submit = handleSubmit((values) => {
    const body = { asset_id: Number(values.asset_id), reason: values.reason.trim() };
    const done = (message: string) => ({ onSuccess: () => { toast.success(message); onClose(); }, onError: (error: Error) => { setServerErrors(error, setError); toast.error(error.message); } });
    if (editing) mutations.change.mutate({ id: editing.id, body }, done('Asset request updated.'));
    else mutations.ask.mutate(body, done('Asset request sent. HR will confirm it.'));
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
          <ControlledField control={control} name="asset_id" type="select" id="ar-asset" label="Asset" required placeholder={askable.isPending ? 'Loading assets…' : 'Choose an asset'} options={options} />
          <ControlledField control={control} name="reason" type="textarea" id="ar-reason" label="Reason" required rows={3} maxLength={1000} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
