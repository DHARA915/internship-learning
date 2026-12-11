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

/** Give the employee a unit: choose the asset (the one asked for, or another), then the item by serial number, and add a photo if wanted. The request becomes Confirmed at once. */
export function ApproveRequestDialog({ request, onClose }: { request: AssetRequest | null; onClose: () => void }) {
  const mutations = useRequestAllocationMutations();
  const assets = useRequestAssetChoices(!!request);
  const { control, handleSubmit, reset, setError, setValue, watch } = useForm<ApproveValues>({ defaultValues: { asset_id: '', asset_item_id: '', image: [] }, resolver: zodResolver(approveSchema) });
  const assetId = watch('asset_id');
  const units = useAssetUnits(request && assetId ? Number(assetId) : null);

  useEffect(() => { if (request) reset({ asset_id: String(request.asset_id), asset_item_id: '', image: [] }); }, [request, reset]);
  if (!request) return null;
  const busy = mutations.approveRequest.isPending;

  const assetOptions = (assets.data ?? []).map((asset) => ({ value: String(asset.id), label: `${asset.name} (${asset.available} available)`, disabled: asset.available === 0 && String(asset.id) !== assetId }));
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
          <p className="text-sm text-text-soft">Asked for <span className="font-medium text-foreground">{request.asset_name}</span>: “{request.reason}”</p>
          <ControlledField control={control} name="asset_id" type="select" id="ap-asset" label="Asset" required clearable={false} options={assetOptions} onValueChange={() => setValue('asset_item_id', '')} />
          <ControlledField control={control} name="asset_item_id" type="select" id="ap-item" label="Serial Number" required placeholder={units.isPending && !!assetId ? 'Loading…' : unitOptions.length ? 'Choose the item' : 'No item available'}
            options={unitOptions} />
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
