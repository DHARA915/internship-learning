import { useState } from 'react';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useAssetHistory } from '@/hooks/queries/assets/useAssetHistory';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { HISTORY_CHIPS, HISTORY_COLUMNS, HISTORY_PRIMARY_COLUMN, historyFilterSections } from '../constants/assetHistory.columns';
import type { AssetHistoryRow } from '../types/assetHistory.types';
import { ASSETS_LIVE } from '../../../shared/assets.live';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

/**
 * Assets → Asset History: who held which unit and when, newest first. Read-only; HR executive, HR manager and Admin. Inside an
 * employee's profile (`employeeId` given — only ever shown there to HR, never a reporting manager) it shows only that one employee's
 * hand-overs, the same "manage in the Asset module" view, just narrowed.
 */
export default function AssetHistoryPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const embedded = profileOf !== undefined;
  const listKey = embedded ? `assets.history.profile.${profileOf}` : 'assets.history';
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(listKey, search);
  const { filters } = list;
  const [viewing, setViewing] = useState<number | null>(null);
  const history = useAssetHistory({
    status: filters.status || undefined, condition: filters.condition || undefined, assigned_from: filters.assigned_from || undefined, assigned_to: filters.assigned_to || undefined,
    employee_id: profileOf, search: search || undefined, page: list.page, per_page: list.perPage,
  });
  const sections = historyFilterSections();
  const chips = describeFilters(sections, filters);
  const rows = history.data?.data ?? [];
  const viewed = rows.find((row) => row.id === viewing);

  return (
    <ListPage<AssetHistoryRow>
      live={ASSETS_LIVE} columnsKey={listKey} hiddenColumns={['category']} title="Asset History" embedded={embedded} searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => (key === 'assigned_from' ? list.removeRange('assigned_from', 'assigned_to') : list.removeFilter(key))} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      rows={rows} loading={history.isPending} error={history.isError ? (history.error as Error) : null} onRetry={() => void history.refetch()}
      primaryColumn={HISTORY_PRIMARY_COLUMN} columns={HISTORY_COLUMNS} rowAccent={(row) => STATE_LOOK[row.returned_at ? 'confirmed' : 'working'].edge} emptyTitle="No asset history found" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={HISTORY_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      pagination={(history.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={history.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Asset History" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={`${viewed.asset_name} · ${viewed.serial_no}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([HISTORY_PRIMARY_COLUMN, ...HISTORY_COLUMNS], viewed)} />
      )}
    </ListPage>
  );
}
