import { useEffect, useMemo, useState } from 'react';
import { ListFilter } from 'lucide-react';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useActivities } from '@/hooks/queries/attendance/useActivities';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { DataTable } from '@/components/common/DataTable';
import { FilterDrawer, AppliedFilters, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ACTIVITY_COLUMNS, ACTIVITY_PRIMARY_COLUMN } from '../constants/activity.columns';
import { activityFilterSections } from '../constants/activity.filters';
import type { ActivityFilters, ActivityRow } from '../types/clock.types';

/** /attendance/check-in-check-out: Horilla "Check-in / Check-out Log". One row per session; you see your own, your team's or everyone's by your permission. */
export default function ActivityLogPage() {
  useDocumentTitle('Check-in / Check-out Log');
  const [filters, setFilters] = useState<ActivityFilters>({});
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);

  const params = useMemo(() => ({ ...filters, name_or_badge: search || filters.name_or_badge || undefined, page, per_page: perPage }), [filters, search, page, perPage]);
  useEffect(() => setPage(1), [filters, search, perPage]);
  const list = useActivities(params);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: lookups } = useEmployeeLookups();

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const sections = useMemo(() => activityFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);

  const applyFilters = (values: FilterValues) => {
    const { name_or_badge: name = '', ...rest } = values;
    setFilters(rest as ActivityFilters);
    setSearchText(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => {
    if (key === 'name_or_badge') { setSearchText(''); setFilters(({ name_or_badge: _removed, ...rest }) => rest); return; }
    setFilters((previousFilters) => {
      const next = { ...previousFilters } as Record<string, string | undefined>;
      delete next[key];
      if (key === 'date_from') delete next.date_to;
      return next as ActivityFilters;
    });
  };
  const clearAll = () => applyFilters({});

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Check-in / Check-out Log</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
        </div>
      </div>

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} />

      <div className="rounded-md bg-card p-2 shadow-card">
        {list.isError ? (
          <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
        ) : (
          <DataTable<ActivityRow>
            rows={rows}
            loading={list.isPending}
            empty={<EmptyState title="No check-ins or check-outs found">{chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}</EmptyState>}
            primaryColumn={ACTIVITY_PRIMARY_COLUMN}
            columns={ACTIVITY_COLUMNS}
          />
        )}
        {total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Check-in / Check-out Log" sections={sections} values={filterValues} onApply={applyFilters} />
    </div>
  );
}
