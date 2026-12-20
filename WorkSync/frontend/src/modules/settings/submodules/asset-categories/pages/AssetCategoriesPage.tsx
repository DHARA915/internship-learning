import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useAssetCategories, useAssetCategoryMutations } from '@/hooks/queries/assets/useAssetCategories';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useRecordList } from '@/components/common/record-list';
import { formatDate } from '@/utils/date';
import { AssetCategoryFormDialog, type AssetCategory } from '@/modules/assets';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'settings.asset-categories';

const NAME_COLUMN: DataTableColumn<AssetCategory> = { key: 'name', header: 'Category', sortKey: 'name', width: 240, text: (category) => category.name };
const COLUMNS: DataTableColumn<AssetCategory>[] = [
  { key: 'description', header: 'Description', width: 320, text: (category) => category.description ?? '-' },
  { key: 'asset_count', header: 'Assets', width: 90, text: (category) => String(category.asset_count) },
  { key: 'created_at', header: 'Created', width: 140, text: (category) => formatDate(category.created_at) },
];

/**
 * Settings → Assets → Asset Categories: search, Create, and a Category / Description table with edit and delete (HR manager and Admin; the HR executive only reads).
 * The same form is offered inside the Create Asset dialog as its last option.
 */
export default function AssetCategoriesPage() {
  const { can } = usePermission();
  const allowed = { create: can(P.assetCategory.create), edit: can(P.assetCategory.edit), delete: can(P.assetCategory.delete) };

  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useListValue<'asc' | 'desc'>(LIST_KEY, 'order', 'asc');
  const list = useAssetCategories({ search: search || undefined, order });
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const { remove } = useAssetCategoryMutations();
  const [target, setTarget] = useState<'new' | AssetCategory | null>(null);

  const onDelete = async (ids: number[]) => {
    try {
      for (const id of ids) await remove.mutateAsync(id);
      toast.success(ids.length === 1 ? 'Category deleted.' : `${ids.length} categories deleted.`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const records = useRecordList<AssetCategory>({
    listKey: LIST_KEY,
    rows, loading: list.isPending, error: list.isError ? (list.error as Error) : null, search, order, noun: 'category', plural: 'categories',
    description: 'The kinds of asset (Laptop, Mobile Phone, Furniture...). Choose one when you create an asset.',
    can: allowed, onEdit: setTarget, onDelete, deleting: remove.isPending, chooseColumns: true,
    details: { title: (category) => category.name, fields: (category) => [['Description', category.description ?? '-'], ['Assets', String(category.asset_count)], ['Created', formatDate(category.created_at)]] },
  });

  return (
    <ListPage<AssetCategory>
      title="Asset Categories" live={{ topic: LIVE_TOPICS.assets, queryKey: queryKeys.assets.all }} {...records.listProps}
      searchText={searchText} onSearch={setSearchText} createLabel="Create" onCreate={allowed.create ? () => setTarget('new') : undefined}
      loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={NAME_COLUMN} columns={COLUMNS} columnsKey="settings.asset-categories"
      sort={{ key: 'name', order }} onSort={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
    >
      {records.dialogs}
      <AssetCategoryFormDialog target={target} onClose={() => setTarget(null)} allowAddAnother />
    </ListPage>
  );
}
