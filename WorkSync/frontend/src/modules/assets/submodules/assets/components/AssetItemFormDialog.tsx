import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useAssetMutations } from '@/hooks/queries/assets/useAssets';
import { assetItemSchema, type AssetItemValues } from '../schemas/asset.schema';
import type { AssetItem } from '../types/asset.types';

const STATUS_OPTIONS = [
  { label: 'Available', value: 'available' },
  { label: 'Damaged', value: 'damaged' },
  { label: 'Lost', value: 'lost' },
];

/** Edit one item of an asset: its serial number and whether it can be given out. */
export function AssetItemFormDialog({ assetId, item, onClose }: { assetId: number; item: AssetItem | null; onClose: () => void }) {
  const { updateItem } = useAssetMutations();
  const { control, handleSubmit, reset, setError } = useForm<AssetItemValues>({
    resolver: zodResolver(assetItemSchema), defaultValues: { serial_no: '', status: 'available' },
  });

  useEffect(() => {
    if (item) reset({ serial_no: item.serial_no, status: item.status !== 'allocated' ? item.status : 'available' });
  }, [item]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = handleSubmit(async (values) => {
    if (!item) return;
    try {
      const saved = await updateItem.mutateAsync({ id: assetId, itemId: item.id, body: { serial_no: values.serial_no.trim(), status: values.status } });
      toast.success(`Item ${saved.serial_no} updated.`);
      onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the item');
    }
  });
  const busy = updateItem.isPending;

  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && !busy && onClose()}>
      {item && (
        <DialogContent title="Update Item" size="sm" footer={
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        }>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <ControlledField control={control} name="serial_no" id="asset-item-serial-no" type="text" label="Serial Number" required maxLength={80} />
            <ControlledField control={control} name="status" id="asset-item-status" type="select" label="Status" required options={STATUS_OPTIONS}
              help="Damaged and lost items are not offered to employees. An item with an employee cannot be edited until it is returned." />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
