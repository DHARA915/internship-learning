import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { useAsset } from '@/hooks/queries/assets/useAssets';
import { formatDate } from '@/utils/date';
import { ASSET_STATUS } from '../constants/asset.status';
import { formatCost } from '../constants/asset.columns';
import type { Asset } from '../types/asset.types';
import { AssetItemsPanel } from './AssetItemsPanel';
import { AssetLifecycle } from './AssetLifecycle';

interface Props {
  assetId: number;
  /** The rows of the list behind the window, for ‹ ›. */
  rows: Asset[];
  can: { create: boolean; edit: boolean; delete: boolean };
  onNavigate: (id: number) => void;
  onEdit: (asset: Asset) => void;
  onDelete: (asset: Asset) => void;
  onClose: () => void;
}

/** The Assets row's details: the asset's facts, its lifecycle (total, status, allocated, remaining) and its items. */
export function AssetDetailsDialog({ assetId, rows, can, onNavigate, onEdit, onDelete, onClose }: Props) {
  const detail = useAsset(assetId);
  const listed = rows.find((row) => row.id === assetId);
  const asset = detail.data ?? undefined;
  if (!asset && !listed) return null;
  const shown = asset ?? listed!;
  const status = ASSET_STATUS[shown.status];
  return (
    <RecordDetailDialog title={shown.name} size="lg" onClose={onClose} nav={listed ? detailNav(rows, listed, onNavigate) : undefined}
      heading={{ look: 'record', title: shown.name, subtitle: `${shown.category_name} · ${shown.batch_number}`, badge: <Badge tone={STATE_TONE[status.state]}>{status.label}</Badge> }}
      layout="stacked"
      facts={[
        { label: 'Purchased', value: formatDate(shown.purchase_date) },
        { label: 'Cost / Item', value: formatCost(shown.cost_per_item) },
        { label: 'Total Cost', value: formatCost(shown.cost_per_item * shown.total) },
        { label: 'Warranty Expiry', value: shown.warranty_expiry ? `${formatDate(shown.warranty_expiry)}${shown.expired ? ' (expired)' : ''}` : '-' },
        { label: 'Serial Series', value: shown.serial_start },
        { label: 'Description', value: shown.description, wide: true },
      ]}
      actions={[can.edit && { label: 'Edit', variant: 'outline', onClick: () => onEdit(shown) }, can.delete && { label: 'Delete', variant: 'destructive', onClick: () => onDelete(shown) }]}>
      {asset && <AssetLifecycle asset={asset} />}
      <AssetItemsPanel assetId={assetId} can={can} />
    </RecordDetailDialog>
  );
}
