import type { DetailAction, DetailFact, DetailHeading } from '@/components/common/RecordDetailDialog';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import type { Asset } from '../types/asset.types';
import { formatCost } from './asset.columns';
import { ASSET_STATUS } from './asset.status';

/** The Assets row's details: the asset's heading, facts and the buttons its viewer may use (`can` = the viewer's permissions). */
export function assetDetail(asset: Asset, can: { edit: boolean; delete: boolean }, handlers: { onEdit: (asset: Asset) => void; onDelete: (asset: Asset) => void }): {
  heading: DetailHeading; facts: DetailFact[]; actions: (DetailAction | false)[];
} {
  const status = ASSET_STATUS[asset.status];
  return {
    heading: { look: 'record', title: asset.name, subtitle: `${asset.category_name} · ${asset.batch_number}`, badge: <Badge tone={STATE_TONE[status.state]}>{status.label}</Badge> },
    facts: [
      { label: 'Purchased', value: formatDate(asset.purchase_date) },
      { label: 'Cost / Item', value: formatCost(asset.cost_per_item) },
      { label: 'Total Cost', value: formatCost(asset.cost_per_item * asset.total) },
      { label: 'Warranty Expiry', value: asset.warranty_expiry ? `${formatDate(asset.warranty_expiry)}${asset.expired ? ' (expired)' : ''}` : '-' },
      { label: 'Serial Series', value: asset.serial_start },
      { label: 'Description', value: asset.description, wide: true },
    ],
    actions: [can.edit && { label: 'Edit', variant: 'outline', onClick: () => handlers.onEdit(asset) }, can.delete && { label: 'Delete', variant: 'destructive', onClick: () => handlers.onDelete(asset) }],
  };
}
