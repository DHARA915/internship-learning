import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useAssetBatches, useAssetBatchMutations } from '@/hooks/queries/assets/useAssetBatches';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { SettingsListPanel } from '@/components/common/settings-list';
import { formatDate } from '@/utils/date';
import { AssetBatchFormDialog } from '../components/AssetBatchFormDialog';
import type { AssetBatch } from '../types/assetBatch.types';

type BatchRow = AssetBatch & { name: string };
const NUMBER_COLUMN: DataTableColumn<BatchRow> = { key: 'batch_number', header: 'Batch Number', sortKey: 'name', width: 200, text: (batch) => batch.batch_number };
const COLUMNS: DataTableColumn<BatchRow>[] = [
  { key: 'description', header: 'Description', width: 320, text: (batch) => batch.description ?? '-' },
  { key: 'asset_count', header: 'Assets', width: 90, text: (batch) => String(batch.asset_count) },
  { key: 'item_count', header: 'Items', width: 90, text: (batch) => String(batch.item_count) },
  { key: 'created_at', header: 'Created', width: 140, text: (batch) => formatDate(batch.created_at) },
];

/**
 * Assets → Asset Batches: search, Create, and a Batch Number / Description table with a details window, edit and delete (HR manager and Admin; the HR executive only reads).
 * The same form is offered inside the Create Asset dialog as its last option.
 */
export default function AssetBatchesPage() {
  useDocumentTitle('Asset Batches');
  useLiveRefresh(LIVE_TOPICS.assets, queryKeys.assets.all);
  const { can } = usePermission();
  const allowed = { create: can(P.assetBatch.create), edit: can(P.assetBatch.edit), delete: can(P.assetBatch.delete) };

  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useAssetBatches({ search: search || undefined, order });
  // The shared settings list names its rows by `name`; a batch is named by its number.
  const rows = useMemo<BatchRow[]>(() => (list.data ?? []).map((batch) => ({ ...batch, name: batch.batch_number })), [list.data]);
  const { remove } = useAssetBatchMutations();
  const [target, setTarget] = useState<'new' | AssetBatch | null>(null);

  const onDelete = async (ids: number[]) => {
    try {
      for (const id of ids) await remove.mutateAsync(id);
      toast.success(ids.length === 1 ? 'Batch deleted.' : `${ids.length} batches deleted.`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <SettingsListPanel<BatchRow>
      look="card" title="Asset Batches" noun="batch" plural="batches" description="Purchase lots that assets are grouped under. Choose a batch when you create an asset."
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={NUMBER_COLUMN} columns={COLUMNS} columnsKey="assets.asset-batches"
      details={{ title: (batch) => batch.batch_number, fields: (batch) => [['Description', batch.description ?? '-'], ['Assets', String(batch.asset_count)], ['Items', String(batch.item_count)], ['Created', formatDate(batch.created_at)]] }}
      can={allowed} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <AssetBatchFormDialog target={target} onClose={() => setTarget(null)} allowAddAnother />
    </SettingsListPanel>
  );
}
