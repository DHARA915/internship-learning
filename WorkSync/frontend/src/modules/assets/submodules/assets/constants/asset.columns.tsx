import { CalendarDays, Package } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import type { Option } from '@/components/common/form-field';
import type { Asset } from '../types/asset.types';
import { ASSET_STATUS } from './asset.status';

/** "1,250.00": the cost of one item. */
export const formatCost = (cost: number) => new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cost);

export const ASSET_PRIMARY_COLUMN: DataTableColumn<Asset> = { key: 'name', header: 'Asset', width: 220, text: (asset) => asset.name };

/** Columns of the Assets list; the user can hide or reorder them with the column chooser. */
export const ASSET_COLUMNS: DataTableColumn<Asset>[] = [
  { key: 'category', header: 'Category', width: 150, text: (asset) => asset.category_name },
  { key: 'batch', header: 'Batch', width: 150, text: (asset) => asset.batch_number },
  { key: 'purchase_date', header: 'Purchased', width: 130, text: (asset) => formatDate(asset.purchase_date) },
  { key: 'cost', header: 'Cost / Item', width: 120, text: (asset) => formatCost(asset.cost_per_item) },
  { key: 'total', header: 'Total', width: 80, text: (asset) => String(asset.total) },
  { key: 'allocated', header: 'Allocated', width: 100, text: (asset) => String(asset.allocated) },
  { key: 'available', header: 'Remaining', width: 100, text: (asset) => String(asset.available) },
  {
    key: 'warranty', header: 'Warranty Expiry', width: 190, text: (asset) => (asset.warranty_expiry ? formatDate(asset.warranty_expiry) : '-'),
    cell: (asset) => (asset.warranty_expiry
      ? <span className="inline-flex items-center gap-2">{formatDate(asset.warranty_expiry)}{asset.expired && <Badge tone={STATE_TONE.rejected} size="xs">Expired</Badge>}</span>
      : '-'),
  },
  {
    key: 'status', header: 'Status', width: 140, text: (asset) => ASSET_STATUS[asset.status].label,
    cell: (asset) => <Badge tone={STATE_TONE[ASSET_STATUS[asset.status].state]}>{ASSET_STATUS[asset.status].label}</Badge>,
  },
];

/** The Filter drawer of the Assets list; the category and batch lists come from the server. */
export const assetFilterSections = (categories: Option[], batches: Option[]): FilterSection[] => [
  {
    title: 'Asset', icon: <Package className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: [{ value: 'available', label: 'Available' }, { value: 'not_available', label: 'Not Available' }] },
      { key: 'category_id', label: 'Category', type: 'select', options: categories },
      { key: 'batch_id', label: 'Batch', type: 'select', options: batches },
    ],
  },
  {
    title: 'Dates', icon: <CalendarDays className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'purchase_from', label: 'Purchase Date', type: 'dateRange', toKey: 'purchase_to' },
      { key: 'warranty', label: 'Warranty', type: 'select', options: [{ value: 'expired', label: 'Expired' }, { value: 'active', label: 'Still covered' }, { value: 'none', label: 'No warranty' }] },
    ],
  },
];
