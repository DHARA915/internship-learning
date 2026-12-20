import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useAssetBatches, useAssetBatchMutations } from '@/hooks/queries/assets/useAssetBatches';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useRecordList } from '@/components/common/record-list';
import { formatDate } from '@/utils/date';
import { AssetBatchFormDialog } from '../components/AssetBatchFormDialog';
import type { AssetBatch } from '../types/assetBatch.types';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'assets.asset-batches';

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
  const { can } = usePermission();
  const allowed = { create: can(P.assetBatch.create), edit: can(P.assetBatch.edit), delete: can(P.assetBatch.delete) };

  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useListValue<'asc' | 'desc'>(LIST_KEY, 'order', 'asc');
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

  const records = useRecordList<BatchRow>({
    listKey: LIST_KEY,
    rows, loading: list.isPending, error: list.isError ? (list.error as Error) : null, search, order, noun: 'batch', plural: 'batches',
    description: 'Purchase lots that assets are grouped under. Choose a batch when you create an asset.',
    can: allowed, onEdit: (row) => setTarget(row), onDelete, deleting: remove.isPending, chooseColumns: true,
    details: { title: (batch) => batch.batch_number, fields: (batch) => [['Description', batch.description ?? '-'], ['Assets', String(batch.asset_count)], ['Items', String(batch.item_count)], ['Created', formatDate(batch.created_at)]] },
  });

  return (
    <ListPage<BatchRow>
      title="Asset Batches" live={{ topic: LIVE_TOPICS.assets, queryKey: queryKeys.assets.all }} {...records.listProps}
      searchText={searchText} onSearch={setSearchText} createLabel="Create" onCreate={allowed.create ? () => setTarget('new') : undefined}
      loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={NUMBER_COLUMN} columns={COLUMNS} columnsKey="assets.asset-batches"
      sort={{ key: 'name', order }} onSort={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
    >
      {records.dialogs}
      <AssetBatchFormDialog target={target} onClose={() => setTarget(null)} allowAddAnother />
    </ListPage>
  );
}
