import { toast } from 'sonner';
import { SettingsFormDialog, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { useAssetMutations } from '@/hooks/queries/assets/useAssets';
import type { AssetItem } from '../types/asset.types';

const FIELDS: SettingsField[] = [
  { name: 'serial_no', label: 'Serial Number', type: 'text', required: true, maxLength: 80 },
  {
    name: 'status', label: 'Status', type: 'select', required: true,
    options: [{ label: 'Available', value: 'available' }, { label: 'Damaged', value: 'damaged' }, { label: 'Lost', value: 'lost' }],
    help: 'Damaged and lost items are not offered to employees. An item with an employee cannot be edited until it is returned.',
  },
];

/** Edit one item of an asset: its serial number and whether it can be given out. */
export function AssetItemFormDialog({ assetId, item, onClose }: { assetId: number; item: AssetItem | null; onClose: () => void }) {
  const { updateItem } = useAssetMutations();
  const submit = async (values: SettingsValues) => {
    if (!item) return;
    const saved = await updateItem.mutateAsync({ id: assetId, itemId: item.id, body: { serial_no: String(values.serial_no).trim(), status: values.status as 'available' | 'damaged' | 'lost' } });
    toast.success(`Item ${saved.serial_no} updated.`);
  };
  return (
    <SettingsFormDialog open={!!item} onClose={onClose} resetKey={item ? String(item.id) : 'none'} idPrefix="asset-item" title="Update Item" fields={FIELDS} size="sm"
      initialValues={{ serial_no: item?.serial_no ?? '', status: item && item.status !== 'allocated' ? item.status : 'available' }} onSubmit={submit} />
  );
}
