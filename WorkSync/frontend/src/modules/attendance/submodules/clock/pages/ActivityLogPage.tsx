import { useEffect, useMemo, useState } from 'react';
import { ListFilter } from 'lucide-react';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { cn } from '@/lib/cn';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useActivities } from '@/hooks/queries/attendance/useActivities';
import { usePermission } from '@/hooks/auth/usePermission';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { DataTable } from '@/components/common/DataTable';
import { FilterDrawer, AppliedFilters, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ACTIVITY_COLUMNS, ACTIVITY_PRIMARY_COLUMN } from '../constants/activity.columns';
import { PageTitle } from '../../../shared/PageTitle';
import { lockedFilterValues, lookupsForView, withLocked, withoutLocked } from '../../../shared/workInfoFilters';
import { activityFilterSections } from '../constants/activity.filters';
import type { ActivityFilters, ActivityRow, ActivityView } from '../types/clock.types';

/** /attendance/check-in-check-out: Horilla "Check-in / Check-out Log". One row per session; you see your own, your team's or everyone's by your permission. */
export default function ActivityLogPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const [filters, setFilters] = useState<ActivityFilters>({});
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);

  // Managers and HR (their scope reaches other people) get two tabs: My Log and Team Log. Employees see only their own
  // log and Super Admin (no employee record) one list with everyone, so neither gets tabs.
  const { scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: on your own profile it works exactly like this page; on someone else's it lists only that employee's log.
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const reachesOthers = pinned === undefined && employeeId !== null && !['own', null].includes(scopeOf('attendance.activity.view'));
  const [chosenView, setChosenView] = useState<ActivityView>('own');
  const view = pinned !== undefined ? (reaches('attendance.activity.view', pinned) ? 'team' : undefined) : reachesOthers ? chosenView : undefined;

  const params = useMemo(() => ({ ...filters, ...(pinned !== undefined && { employee_id: String(pinned) }), name_or_badge: search || filters.name_or_badge || undefined, view, page, per_page: perPage }), [filters, pinned, search, view, page, perPage]);
  useEffect(() => setPage(1), [filters, search, perPage, view]);
  const list = useActivities(params, pinned === undefined || view === 'team');
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: lookups } = useScopedLookups('attendance.activity.view');

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const sections = useMemo(() => activityFilterSections(lookupsForView(lookups, view === 'team', employeeId), pinned !== undefined), [lookups, view, employeeId, pinned]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const locked = lockedFilterValues(lookups, view === 'team', employeeId);

  const applyFilters = (values: FilterValues) => {
    const { name_or_badge: name = '', ...rest } = withoutLocked(values, locked);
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
      {!embedded && <PageTitle value="Check-in / Check-out Log" />}
      <div className={cn('flex flex-wrap items-center justify-between gap-3', embedded ? 'mb-3' : 'mb-6')}>
        {!embedded ? <h1 className="text-lg font-semibold">Check-in / Check-out Log</h1> : <span />}
        <div className="flex flex-wrap items-center gap-2">
          {pinned === undefined && <SearchInput value={searchText} onChange={setSearchText} />}
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
        </div>
      </div>

      {reachesOthers && (
        <Tabs value={chosenView} onValueChange={(tabValue) => setChosenView(tabValue as ActivityView)} className="mb-3">
          <TabsList look="sub" aria-label="Check-in / Check-out Log view">
            <TabsTrigger value="own" look="sub">My Log</TabsTrigger>
            <TabsTrigger value="team" look="sub">Team Log</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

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

      {/* The drawer keeps its own copy of the values, so it starts again when the locked ones (the person's own name and department) arrive. */}
      <FilterDrawer key={Object.values(locked).join('-')} open={filterOpen} onOpenChange={setFilterOpen} title="Filter Check-in / Check-out Log" sections={sections} values={withLocked(filterValues, locked)} onApply={applyFilters} />
    </div>
  );
}
