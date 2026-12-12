import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { useAssetUnits, useRequestAllocationMutations, useRequestAssetChoices } from '@/hooks/queries/assets/useRequestAllocation';
import { IMAGE_FILE_ACCEPT, IMAGE_FILE_MAX_BYTES, IMAGE_FILE_TYPES } from '../constants/requestAllocation.status';
import { approveSchema, type ApproveValues } from '../schemas/requestAllocation.schema';
import type { AssetRequest } from '../types/requestAllocation.types';

/**
 * Give the employee a unit. The request names only a kind of asset (its category) and what for, so HR decides here: which asset (those of the requested category
 * first, any other asset is possible) and then which item by serial number, with an optional photo. The request becomes Confirmed at once.
 */
export function ApproveRequestDialog({ request, onClose }: { request: AssetRequest | null; onClose: () => void }) {
  const mutations = useRequestAllocationMutations();
  const assets = useRequestAssetChoices(!!request);
  const { control, handleSubmit, reset, setError, setValue, watch } = useForm<ApproveValues>({ defaultValues: { asset_id: '', asset_item_id: '', image: [] }, resolver: zodResolver(approveSchema) });
  const assetId = watch('asset_id');
  const units = useAssetUnits(request && assetId ? Number(assetId) : null);

  // Start on the only asset of the requested category that has an item to give, when there is exactly one.
  const loaded = assets.data;
  useEffect(() => {
    if (!request) return;
    const fitting = (loaded ?? []).filter((asset) => asset.category_id === request.category_id && asset.available > 0);
    reset({ asset_id: fitting.length === 1 ? String(fitting[0]!.id) : '', asset_item_id: '', image: [] });
  }, [request, loaded, reset]);
  if (!request) return null;
  const busy = mutations.approveRequest.isPending;

  // The requested category's assets come first; an asset with nothing available cannot be chosen.
  const ordered = [...(assets.data ?? [])].sort((first, second) => Number(second.category_id === request.category_id) - Number(first.category_id === request.category_id));
  const assetOptions = ordered.map((asset) => ({ value: String(asset.id), label: `${asset.name} (${asset.category_name}, ${asset.available} available)`, disabled: asset.available === 0 && String(asset.id) !== assetId }));
  const unitOptions = (units.data ?? []).map((item) => ({ value: String(item.id), label: item.serial_no }));
  const submit = handleSubmit((values) => {
    mutations.approveRequest.mutate({ id: request.id, body: { asset_id: Number(values.asset_id), asset_item_id: Number(values.asset_item_id) }, file: values.image[0] ?? null }, {
      onSuccess: () => { toast.success(`Asset given to ${request.employee.name}. The request is confirmed.`); onClose(); },
      onError: (error) => { setServerErrors(error, setError); toast.error(error.message); },
    });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={`Give an Asset to ${request.employee.name}`} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Confirm'}</Button>
        </>
      )}>
        <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <p className="text-sm text-text-soft">Asked for <span className="font-medium text-foreground">{request.category_name}</span>: “{request.description}”</p>
          <ControlledField control={control} name="asset_id" type="select" id="ap-asset" label="Asset" required placeholder={assets.isPending ? 'Loading assets…' : 'Choose the asset'} options={assetOptions} onValueChange={() => setValue('asset_item_id', '')} />
          <ControlledField control={control} name="asset_item_id" type="select" id="ap-item" label="Serial Number" required
            placeholder={!assetId ? 'Choose the asset first' : units.isPending ? 'Loading…' : unitOptions.length ? 'Choose the item' : 'No item available'} options={unitOptions} />
          <Controller control={control} name="image" render={({ field, fieldState }) => (
            <FieldWrapper id="ap-image" label="Image" error={fieldState.error?.message}>
              <FileDrop id="ap-image" files={field.value} onChange={(picked) => field.onChange(picked.slice(0, 1))} types={IMAGE_FILE_TYPES} accept={IMAGE_FILE_ACCEPT} maxBytes={IMAGE_FILE_MAX_BYTES} maxFiles={1} invalid={!!fieldState.error} />
            </FieldWrapper>
          )} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
