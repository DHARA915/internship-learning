import { useMemo, useState } from 'react';
import { Copy, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAssetItems, useAssetMutations } from '@/hooks/queries/assets/useAssets';
import { useDebounce } from '@/hooks/common/useDebounce';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { Badge } from '@/components/ui/badge';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { ITEM_STATUS } from '../constants/asset.status';
import type { AssetItem } from '../types/asset.types';
import { AssetItemFormDialog } from './AssetItemFormDialog';
import { useListValue } from '@/hooks/store/useListValue';

const ITEM_CHIPS: QuickFilter[] = Object.entries(ITEM_STATUS).map(([value, itemStatus]) => ({ key: 'status', value, label: itemStatus.label, dot: STATE_LOOK[itemStatus.state].dot, text: STATE_LOOK[itemStatus.state].text }));
const SERIAL_COLUMN: DataTableColumn<AssetItem> = { key: 'serial_no', header: 'Serial Number', width: 220, text: (item) => item.serial_no };
const STATUS_COLUMN: DataTableColumn<AssetItem> = {
  key: 'status', header: 'Status', width: 150, text: (item) => ITEM_STATUS[item.status].label,
  cell: (item) => <Badge tone={STATE_TONE[ITEM_STATUS[item.status].state]}>{ITEM_STATUS[item.status].label}</Badge>,
};

interface Props { assetId: number; can: { create: boolean; edit: boolean; delete: boolean } }

/** The items (units) of one asset, with a serial search and status chips. Duplicate adds the next serial of the series; edit and delete follow the asset permissions, and the server explains when an item is with an employee. */
export function AssetItemsPanel({ assetId, can }: Props) {
  const listKey = `assets.assets.items.${assetId}`;
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim());
  const [status, setStatus] = useListValue<string>(listKey, 'status', '');
  const items = useAssetItems(assetId, useMemo(() => ({ search: search || undefined, status: status || undefined }), [search, status]));
  const { duplicateItem, removeItem } = useAssetMutations();
  const [editing, setEditing] = useState<AssetItem | null>(null);
  const [deleting, setDeleting] = useState<AssetItem | null>(null);

  const duplicate = (item: AssetItem) => duplicateItem.mutate({ id: assetId, itemId: item.id }, {
    onSuccess: (added) => toast.success(`Item ${added.serial_no} added.`), onError: (error) => toast.error(error.message),
  });
  const remove = () => {
    if (!deleting) return;
    removeItem.mutate({ id: assetId, itemId: deleting.id }, {
      onSuccess: () => { toast.success(`Item ${deleting.serial_no} deleted.`); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };
  const anyAction = can.create || can.edit || can.delete;
  const rows = items.data ?? [];

  return (
    <ListPage<AssetItem>
      title="Items" embedded searchText={searchText} onSearch={setSearchText} searchPlaceholder="Search serial..."
      summary={<h3 className="mb-2 text-sm font-semibold">Items ({rows.length})</h3>}
      quickFilters={<QuickFilters label="Status" items={ITEM_CHIPS} values={{ status }} onToggle={(_key, value) => setStatus(status === value ? '' : value)} />}
      rows={rows} loading={items.isPending} error={items.isError ? (items.error as Error) : null} onRetry={() => void items.refetch()}
      primaryColumn={SERIAL_COLUMN} columns={[STATUS_COLUMN]} rowAccent={(item) => STATE_LOOK[ITEM_STATUS[item.status].state].edge} actionsWidth={20 + 3 * 32}
      emptyTitle={searchText || status ? 'No items match this search.' : 'This asset has no items.'}
      rowActions={anyAction ? (item) => (
        <>
          {can.create && <RowActionButton label={`Duplicate ${item.serial_no}`} onClick={() => duplicate(item)}><Copy /></RowActionButton>}
          {can.edit && <RowActionButton label={`Edit ${item.serial_no}`} onClick={() => setEditing(item)}><SquarePen /></RowActionButton>}
          {can.delete && <RowActionButton tone="danger" label={`Delete ${item.serial_no}`} onClick={() => setDeleting(item)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <AssetItemFormDialog assetId={assetId} item={editing} onClose={() => setEditing(null)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={removeItem.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)}
        message={deleting ? `Are you sure you want to delete item ${deleting.serial_no}? This cannot be undone.` : ''} />
    </ListPage>
  );
}
