import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useAssetBatches } from '@/hooks/queries/assets/useAssetBatches';
import { useAssetCategories } from '@/hooks/queries/assets/useAssetCategories';
import { useAsset, useAssetMutations, useAssets, useAssetUsage } from '@/hooks/queries/assets/useAssets';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { assetDetail } from '../constants/asset.detail';
import { AssetItemsPanel } from '../components/AssetItemsPanel';
import { AssetLifecycle } from '../components/AssetLifecycle';
import { AssetFormDialog, type AssetFormTarget } from '../components/AssetFormDialog';
import { ASSET_COLUMNS, ASSET_PRIMARY_COLUMN, assetFilterSections } from '../constants/asset.columns';
import { ASSET_QUICK_FILTERS, ASSET_STATUS } from '../constants/asset.status';
import type { Asset } from '../types/asset.types';
import { ASSETS_LIVE } from '../../../shared/assets.live';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'assets.assets';

/** Shown on request through the column chooser; the rest fit one screen. */
const HIDDEN_COLUMNS = ['purchase_date', 'cost'];

/**
 * Assets → Assets: every purchase with its category, batch, cost, warranty and how many items there are, are with employees and remain.
 * Quick filters Available / Not Available / Expired, the Filter drawer, and a details window with the lifecycle and the items. HR manager and Admin manage; HR executive views.
 */
export default function AssetsPage() {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<AssetFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const detail = useAsset(viewing);
  const [deleting, setDeleting] = useState<Asset | null>(null);
  const mutations = useAssetMutations();
  const usage = useAssetUsage(deleting?.id ?? null);

  const assets = useAssets({
    search: search || undefined, status: filters.status || undefined, warranty: filters.warranty || undefined, category_id: filters.category_id || undefined, batch_id: filters.batch_id || undefined,
    purchase_from: filters.purchase_from || undefined, purchase_to: filters.purchase_to || undefined, page: list.page, per_page: list.perPage,
  }, can(P.asset.view));
  const categories = useAssetCategories({}, can(P.asset.view) && can(P.assetCategory.view));
  const batches = useAssetBatches({}, can(P.asset.view) && can(P.assetBatch.view));
  const sections = useMemo(() => assetFilterSections(
    (categories.data ?? []).map((category) => ({ value: String(category.id), label: category.name })),
    (batches.data ?? []).map((batch) => ({ value: String(batch.id), label: batch.batch_number })),
  ), [categories.data, batches.data]);
  const chips = describeFilters(sections, filters);
  const rows = assets.data?.data ?? [];
  // The window opens from the list row at once and fills in from the loaded asset.
  const listedAsset = rows.find((row) => row.id === viewing);
  // While the next asset loads the list row stands in for it, so the window keeps its size.
  const fullAsset = detail.data && !detail.isPlaceholderData ? detail.data : undefined;
  const viewedAsset = viewing !== null ? (fullAsset ?? listedAsset) : undefined;
  const allowed = { create: can(P.asset.create), edit: can(P.asset.edit), delete: can(P.asset.delete) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`Asset "${deleting.name}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  return (
    <ListPage<Asset>
      live={ASSETS_LIVE} columnsKey="assets.assets" hiddenColumns={HIDDEN_COLUMNS} title="Assets" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => (key === 'purchase_from' ? list.removeRange('purchase_from', 'purchase_to') : list.removeFilter(key))} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Create" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={assets.isPending} error={assets.isError ? (assets.error as Error) : null} onRetry={() => void assets.refetch()}
      primaryColumn={ASSET_PRIMARY_COLUMN} columns={ASSET_COLUMNS} rowAccent={(row) => STATE_LOOK[ASSET_STATUS[row.status].state].edge} emptyTitle="No assets found" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={ASSET_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32 + 28}
      rowActions={allowed.edit || allowed.delete ? (row) => (
        <>
          {allowed.edit && <RowActionButton label={`Edit ${row.name}`} onClick={() => setForm({ mode: 'edit', asset: row })}><SquarePen /></RowActionButton>}
          {allowed.delete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(assets.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={assets.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Assets" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewedAsset && (
        <RecordDetailDialog title={viewedAsset.name} size="lg" layout="stacked" onClose={() => setViewing(null)} nav={listedAsset ? detailNav(rows, listedAsset, setViewing) : undefined}
          {...assetDetail(viewedAsset, allowed, { onEdit: (asset) => { setViewing(null); setForm({ mode: 'edit', asset }); }, onDelete: setDeleting })}>
          {fullAsset && <AssetLifecycle asset={fullAsset} />}
          <AssetItemsPanel assetId={viewedAsset.id} can={allowed} />
        </RecordDetailDialog>
      )}
      <AssetFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
