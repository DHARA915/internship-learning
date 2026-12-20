import { useMemo, useState } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useActivities } from '@/hooks/queries/attendance/useActivities';
import { usePermission } from '@/hooks/auth/usePermission';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pagination } from '@/components/common/Pagination';
import { ListPage } from '@/components/common/ListPage';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ACTIVITY_COLUMNS, ACTIVITY_PRIMARY_COLUMN } from '../constants/activity.columns';
import { lookupsForView } from '@/utils/people';
import { activityFilterSections } from '../constants/activity.filters';
import type { ActivityFilters, ActivityRow, ActivityView } from '../types/clock.types';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';
import { useFirstPageOnChange } from '@/hooks/common/useListFilters';

/** /attendance/check-in-check-out: Horilla "Check-in / Check-out Log". One row per session; you see your own, your team's or everyone's by your permission. */
export default function ActivityLogPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  // Managers and HR (their scope reaches other people) get two tabs: My Log and Team Log. Employees see only their own
  // log and Super Admin (no employee record) one list with everyone, so neither gets tabs.
  const { scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: on your own profile it works exactly like this page; on someone else's it lists only that employee's log.
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const listKey = embedded ? `attendance.activity-log.profile.${profileOf}` : 'attendance.activity-log';
  const [filters, setFilters] = useListValue<ActivityFilters>(listKey, 'filters', {});
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useListValue<number>(listKey, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(listKey, 'perPage', DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const reachesOthers = pinned === undefined && employeeId !== null && !['own', null].includes(scopeOf('attendance.activity.view'));
  const [chosenView, setChosenView] = useListValue<ActivityView>(listKey, 'tab', 'own');
  const view = pinned !== undefined ? (reaches('attendance.activity.view', pinned) ? 'team' : undefined) : reachesOthers ? chosenView : undefined;

  const params = useMemo(() => ({ ...filters, ...(pinned !== undefined && { employee_id: String(pinned) }), name_or_badge: search || filters.name_or_badge || undefined, view, page, per_page: perPage }), [filters, pinned, search, view, page, perPage]);
  useFirstPageOnChange(setPage, JSON.stringify([filters, search, perPage, view]));
  const list = useActivities(params, pinned === undefined || view === 'team');
  const { data: lookups } = useScopedLookups('attendance.activity.view');

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const sections = useMemo(() => activityFilterSections(lookupsForView(lookups, view === 'team', employeeId), pinned !== undefined), [lookups, view, employeeId, pinned]);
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
    <ListPage<ActivityRow>
      live={{ topic: LIVE_TOPICS.attendance, queryKey: queryKeys.attendance.all }} title="Check-in / Check-out Log" embedded={embedded}
      searchText={searchText} onSearch={pinned === undefined ? setSearchText : undefined} onOpenFilter={() => setFilterOpen(true)} filters={chips} onRemoveFilter={removeFilter} onClearFilters={clearAll}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={ACTIVITY_PRIMARY_COLUMN} columns={ACTIVITY_COLUMNS} rowAccent={(row) => STATE_LOOK[row.check_out_at ? 'confirmed' : 'working'].edge} emptyTitle="No check-ins or check-outs found"
      tabs={reachesOthers && (
        <Tabs value={chosenView} onValueChange={(tabValue) => setChosenView(tabValue as ActivityView)} className="mb-3">
          <TabsList look="sub" aria-label="Check-in / Check-out Log view">
            <TabsTrigger value="own" look="sub">My Log</TabsTrigger>
            <TabsTrigger value="team" look="sub">Team Log</TabsTrigger>
          </TabsList>
        </Tabs>
      )}
      pagination={total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Check-in / Check-out Log" sections={sections} values={filterValues} onApply={applyFilters} />
    </ListPage>
  );
}
