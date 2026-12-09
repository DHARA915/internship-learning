import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Check, Eye, ListFilter, SquarePlus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceMutations, useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Tabs, TabCount, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
import { DataTable, RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, AppliedFilters, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ATTENDANCE_COLUMNS, ATTENDANCE_PRIMARY_COLUMN, ATTENDANCE_QUICK_FILTERS, attendanceAccent } from '../constants/attendance.columns';
import { attendanceFilterSections } from '../constants/attendance.filters';
import { attendanceService } from '../services/attendance.service';
import { AttendanceDetailDialog } from '../components/AttendanceDetailDialog';
import { SessionFormDialog, type SessionFormTarget } from '../components/SessionFormDialog';
import type { AttendanceDay, AttendanceFilters, AttendanceView } from '../types/attendance.types';

/** The tabs: my own days, the team's days, and the team's closed days still waiting for a confirmation. */
type AttendanceTab = AttendanceView | 'confirm';
const TAB_LABEL: Record<AttendanceTab, string> = { own: 'My Attendances', team: 'Attendances', confirm: 'To Confirm' };

/**
 * /attendance/attendances (Horilla "My Attendances" and "Attendances"): one row per employee per day.
 * Everyone sees their own days; managers and HR get a second tab with the team's (or everyone's) days, where days are validated,
 * corrected and deleted. A clean day (on time, full hours, own punches, no request waiting) confirms itself as it closes; "To Confirm" lists the
 * team's closed days that still need a person (late, early out, short, edited, closed by the system), with a count and a bulk Confirm. Super Admin has no employee record and sees one list with everyone.
 */
export default function AttendancesPage() {
  const { can, scopeOf, employeeId } = usePermission();
  const mayOwn = can(P.myAttendance.view) && employeeId !== null;
  const mayTeam = ![null, 'own'].includes(scopeOf(P.attendance.view));
  const mayConfirm = mayTeam && can(P.attendance.validate);
  const tabsAllowed: AttendanceTab[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : []), ...(mayConfirm ? ['confirm' as const] : [])];
  const [searchParams] = useSearchParams();
  const [chosenTab, setChosenTab] = useState<AttendanceTab>(searchParams.get('tab') === 'confirm' ? 'confirm' : (tabsAllowed[0] ?? 'own'));
  const tab: AttendanceTab = tabsAllowed.includes(chosenTab) ? chosenTab : (tabsAllowed[0] ?? 'own');
  const view: AttendanceView = tab === 'own' ? 'own' : 'team';
  const showTabs = tabsAllowed.length > 1;
  const title = showTabs || view === 'team' ? 'Attendances' : 'My Attendances';
  useDocumentTitle(title);

  const [filters, setFilters] = useState<AttendanceFilters>({});
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [form, setForm] = useState<SessionFormTarget>(null);
  const [confirm, setConfirm] = useState<{ kind: 'delete'; row: AttendanceDay } | null>(null);

  const toConfirm = tab === 'confirm';
  const params = useMemo(() => ({ ...filters, name_or_badge: search || filters.name_or_badge || undefined, view, ...(toConfirm && { to_confirm: 'true' as const }), page, per_page: perPage }), [filters, search, view, toConfirm, page, perPage]);
  useEffect(() => setPage(1), [filters, search, perPage, tab]);
  const list = useAttendances(params, tabsAllowed.length > 0);
  const waiting = useAttendances({ view: 'team', to_confirm: 'true', page: 1, per_page: 1 }, mayConfirm);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: lookups } = useScopedLookups(view === 'own' ? P.myAttendance.view : P.attendance.view);
  const mutations = useAttendanceMutations();

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selection = useRowSelection(rows, (row) => row.can.validate);
  const sections = useMemo(() => attendanceFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const team = view === 'team';
  const mayValidate = team && can(P.attendance.validate);
  const waitingCount = waiting.data?.total ?? 0;

  const applyFilters = (values: FilterValues) => {
    const { name_or_badge: name = '', ...rest } = values;
    setFilters(rest as AttendanceFilters);
    setSearchText(name);
    setFilterOpen(false);
    selection.clear();
  };
  const removeFilter = (key: string) => {
    if (key === 'name_or_badge') { setSearchText(''); setFilters(({ name_or_badge: _removed, ...rest }) => rest); return; }
    setFilters((previousFilters) => {
      const next = { ...previousFilters } as Record<string, string | undefined>;
      delete next[key];
      if (key === 'date_from') delete next.date_to;
      return next as AttendanceFilters;
    });
  };
  const clearAll = () => applyFilters({});
  const toggleQuick = (key: string, value: string) => setFilters((previousFilters) => {
    const next = { ...previousFilters } as Record<string, string | undefined>;
    if (next[key] === value) delete next[key]; else next[key] = value;
    return next as AttendanceFilters;
  });

  const fail = (error: Error) => toast.error(error.message);
  const validate = (ids: number[], validated: boolean) => mutations.validate.mutate({ ids, validated }, {
    onSuccess: ({ updated }) => { toast.success(`${updated} day${updated === 1 ? '' : 's'} ${validated ? 'confirmed' : 'marked pending'}.`); selection.clear(); }, onError: fail,
  });
  const remove = () => {
    if (!confirm) return;
    mutations.remove.mutate(confirm.row.id, { onSuccess: () => { toast.success('Attendance deleted.'); setConfirm(null); }, onError: (error) => { fail(error); setConfirm(null); } });
  };

  const actions = (row: AttendanceDay) => (
    <>
      <RowActionButton label="View" onClick={() => setViewing(row.id)}><Eye /></RowActionButton>
      {row.can.validate && !row.is_validated && <RowActionButton tone="success" label="Confirm" onClick={() => validate([row.id], true)}><Check /></RowActionButton>}
      {row.can.validate && row.is_validated && <RowActionButton tone="danger" label="Mark Pending" onClick={() => validate([row.id], false)}><X /></RowActionButton>}
      {row.can.delete && <RowActionButton label="Delete" onClick={() => setConfirm({ kind: 'delete', row })}><Trash2 /></RowActionButton>}
    </>
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {team && can(P.attendance.export) && <Button variant="outline" onClick={() => attendanceService.exportCsv({ ...params, view: 'team' })}>Export</Button>}
          {team && can(P.attendance.create) && <Button onClick={() => setForm({ mode: 'create' })}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>

      {showTabs && (
        <Tabs value={tab} onValueChange={(tabValue) => { setChosenTab(tabValue as AttendanceTab); selection.clear(); }} className="mb-3">
          <TabsList look="sub" aria-label="Attendances view">
            {tabsAllowed.map((allowedTab) => (
              <TabsTrigger key={allowedTab} value={allowedTab} look="sub">
                {TAB_LABEL[allowedTab]}{allowedTab === 'confirm' && waitingCount > 0 && <TabCount value={waitingCount} />}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} />

      <div className="rounded-md bg-card p-2 shadow-card">
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          {mayValidate ? (
            <SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear}>
              <Button size="sm" className="h-[34px]" disabled={mutations.validate.isPending} onClick={() => validate(selection.picked, true)}>Confirm</Button>
              <Button size="sm" variant="outline" className="h-[34px]" disabled={mutations.validate.isPending} onClick={() => validate(selection.picked, false)}>Mark Pending</Button>
            </SelectionBar>
          ) : <span />}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick filters">
            {ATTENDANCE_QUICK_FILTERS.filter((quick) => !(toConfirm && quick.key === 'is_validated')).map((quick) => {
              const active = (filters as Record<string, string | undefined>)[quick.key] === quick.value;
              return (
                <Button key={`${quick.key}-${quick.value}`} variant="outline" size="sm" aria-pressed={active} onClick={() => toggleQuick(quick.key, quick.value)}
                  className={cn('h-[34px] px-4', active && 'border-primary text-primary')}>
                  <span className={cn('size-3 rounded-full', quick.dot)} /> {quick.label}
                </Button>
              );
            })}
          </div>
        </div>
        {list.isError ? (
          <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
        ) : (
          <DataTable<AttendanceDay>
            rows={rows} loading={list.isPending} primaryColumn={team ? ATTENDANCE_PRIMARY_COLUMN : { ...ATTENDANCE_PRIMARY_COLUMN, width: 200 }}
            columns={ATTENDANCE_COLUMNS} rowAccent={attendanceAccent} rowActions={actions} actionsWidth={132} onRowClick={(row) => setViewing(row.id)}
            selection={mayValidate ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee.name } : undefined}
            empty={<EmptyState title={toConfirm ? 'Nothing to confirm. All closed days are confirmed.' : 'No attendance found'}>{chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}</EmptyState>}
          />
        )}
        {total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Attendances" sections={sections} values={filterValues} onApply={applyFilters} />
      <AttendanceDetailDialog dayId={viewing} onClose={() => setViewing(null)} onEdit={setForm} />
      <SessionFormDialog target={form} onClose={() => setForm(null)} />
      <ConfirmDialog open={!!confirm} message={confirm ? `Delete the attendance of ${confirm.row.employee.name} on ${confirm.row.attendance_date}? Its check-ins and check-outs are removed too.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setConfirm(null)} />
    </div>
  );
}
