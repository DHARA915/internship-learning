import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { AlarmClockPlus, CircleCheckBig, ClipboardCheck, Eye, ListFilter, MessageCircleQuestion, SquarePlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceMutations, useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
import { DataTable, RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { FilterDrawer, AppliedFilters, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ATTENDANCE_COLUMNS, ATTENDANCE_PRIMARY_COLUMN, ATTENDANCE_QUICK_FILTERS, attendanceAccent } from '../constants/attendance.columns';
import { lookupsForView } from '../../../shared/workInfoFilters';
import { PageTitle } from '../../../shared/PageTitle';
import { attendanceFilterSections } from '../constants/attendance.filters';
import { attendanceService } from '../services/attendance.service';
import { AttendanceDetailDialog } from '../components/AttendanceDetailDialog';
import { SessionFormDialog, type SessionFormTarget } from '../components/SessionFormDialog';
import { RequestFormDialog, type RequestFormTarget } from '../../requests/components/RequestFormDialog';
import { MIN_OVERTIME_MINUTES } from '../../../shared/attendance.format';
import { DayRequestDialog, type DayRequestTarget } from '../../requests/components/DayRequestDialog';
import type { AttendanceDay, AttendanceFilters, AttendanceView } from '../types/attendance.types';

const LockMessage = ({ count }: { count: number }) => <>Are you sure? {count === 1 ? 'This day will be confirmed' : `These ${count} days will be confirmed`} and locked. <strong>This action cannot be reverted.</strong></>;
const TAB_LABEL: Record<AttendanceView, string> = { own: 'My Attendances', team: 'Attendances' };

/**
 * /attendance/attendances (Horilla "My Attendances" and "Attendances"): one row per employee per day.
 * Everyone sees their own days; managers and HR get a second tab with the team's (or everyone's) days, where days are validated,
 * corrected and deleted. A clean day (on time, full hours, own punches, no request waiting) is Confirmed as it closes; a day with a problem stays
 * Pending until a manager or HR confirms it ("Confirm" = the day's hours are correct). Overtime is not decided here: that is Attendance Requests.
 * Super Admin has no employee record and sees one list with everyone.
 */
export default function AttendancesPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const { can, scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: on your own profile it works exactly like this page; on someone else's it lists only that employee's days.
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const mayOwn = pinned === undefined && can(P.myAttendance.view) && employeeId !== null;
  const mayTeam = pinned !== undefined ? reaches(P.attendance.view, pinned) : ![null, 'own'].includes(scopeOf(P.attendance.view));
  const [searchParams] = useSearchParams();
  // The dashboard's "Pending Days" card opens the team's list already filtered to the days still Pending.
  const fromDashboard = searchParams.get('pending') === '1';
  const views: AttendanceView[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosenView, setChosenView] = useState<AttendanceView>(fromDashboard && mayTeam ? 'team' : (views[0] ?? 'own'));
  const view: AttendanceView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const showTabs = views.length > 1;
  const title = showTabs || view === 'team' ? 'Attendances' : 'My Attendances';

  const [filters, setFilters] = useState<AttendanceFilters>(fromDashboard && mayTeam ? { is_validated: 'false' } : {});
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [form, setForm] = useState<SessionFormTarget>(null);
  const [dayForm, setDayForm] = useState<DayRequestTarget>(null);
  const [overtimeForm, setOvertimeForm] = useState<RequestFormTarget>(null);
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<{ kind: 'delete'; row: AttendanceDay } | { kind: 'lock'; ids: number[] } | null>(null);

  const params = useMemo(() => ({ ...filters, ...(pinned !== undefined && { employee_id: String(pinned) }), name_or_badge: search || filters.name_or_badge || undefined, view, page, per_page: perPage }), [filters, pinned, search, view, page, perPage]);
  useEffect(() => setPage(1), [filters, search, perPage, view]);
  const list = useAttendances(params, views.length > 0);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: lookups } = useScopedLookups(view === 'own' ? P.myAttendance.view : P.attendance.view);
  const mutations = useAttendanceMutations();

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selection = useRowSelection(rows, (row) => row.can.validate && !row.is_validated);
  const sections = useMemo(() => attendanceFilterSections(lookupsForView(lookups, view === 'team', employeeId), embedded), [lookups, view, employeeId, embedded]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const team = view === 'team';
  const mayValidate = team && can(P.attendance.validate);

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
  // Confirming is final: it always asks first, and a confirmed day is never set back to Pending.
  const lock = () => {
    if (confirm?.kind !== 'lock') return;
    mutations.validate.mutate({ ids: confirm.ids, validated: true }, {
      onSuccess: ({ updated }) => { toast.success(`${updated} day${updated === 1 ? '' : 's'} confirmed.`); selection.clear(); setConfirm(null); }, onError: (error) => { fail(error); setConfirm(null); },
    });
  };
  const remove = () => {
    if (confirm?.kind !== 'delete') return;
    mutations.remove.mutate(confirm.row.id, { onSuccess: () => { toast.success('Attendance deleted.'); setConfirm(null); }, onError: (error) => { fail(error); setConfirm(null); } });
  };

  const reviewRequest = () => navigate('/attendance/attendance-requests?view=team');
  // One icon per situation (hover for its name), so nobody has to guess: the employee asks (own Pending day) or asks for overtime,
  // the approver reviews the waiting request or confirms the day. The server's `can` decides which show.
  const mayAskOvertime = (row: AttendanceDay) => employeeId === row.employee.id && can(P.attendanceRequest.create) && row.clock_status !== 'working'
    && row.overtime_minutes >= MIN_OVERTIME_MINUTES && (row.ot_status === 'none' || row.ot_status === 'rejected');
  const slotAsk = (row: AttendanceDay) => (row.can.request && !row.is_validated) || row.can.review;
  const slotConfirm = (row: AttendanceDay) => row.can.validate && !row.is_validated;
  // The icons keep one column each (an empty slot where a row has no such action), so every row lines up; a column nobody on this page can use is left out.
  const slots = { ask: rows.some(slotAsk), overtime: rows.some(mayAskOvertime), confirm: rows.some(slotConfirm), remove: rows.some((row) => row.can.delete) };
  const actionsWidth = 20 + (1 + Object.values(slots).filter(Boolean).length) * 32;
  const actions = (row: AttendanceDay) => (
    <>
      <RowActionButton label="View" onClick={() => setViewing(row.id)}><Eye /></RowActionButton>
      {slots.ask && (row.can.review
        ? <RowActionButton label={`Review request for day ${row.attendance_date}`} onClick={reviewRequest}><ClipboardCheck /></RowActionButton>
        : slotAsk(row) ? <RowActionButton label={`Ask to confirm day ${row.attendance_date}`} onClick={() => setDayForm({ mode: 'create', day: row })}><MessageCircleQuestion /></RowActionButton> : <RowActionSpacer />)}
      {slots.overtime && (mayAskOvertime(row) ? <RowActionButton label={`Request overtime for day ${row.attendance_date}`} onClick={() => setOvertimeForm({ mode: 'create', date: row.attendance_date })}><AlarmClockPlus /></RowActionButton> : <RowActionSpacer />)}
      {slots.confirm && (slotConfirm(row) ? <RowActionButton tone="success" label={`Confirm day ${row.attendance_date}`} onClick={() => setConfirm({ kind: 'lock', ids: [row.id] })}><CircleCheckBig /></RowActionButton> : <RowActionSpacer />)}
      {slots.remove && (row.can.delete ? <RowActionButton tone="danger" label="Delete" onClick={() => setConfirm({ kind: 'delete', row })}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
    </>
  );

  return (
    <div>
      {!embedded && <PageTitle value={title} />}
      <div className={cn('flex flex-wrap items-center justify-between gap-3', embedded ? 'mb-3' : 'mb-6')}>
        {!embedded ? <h1 className="text-lg font-semibold">{title}</h1> : <span />}
        <div className="flex flex-wrap items-center gap-2">
          {!embedded && <SearchInput value={searchText} onChange={setSearchText} />}
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {team && can(P.attendance.export) && <Button variant="outline" onClick={() => attendanceService.exportCsv({ ...params, view: 'team' })}>Export</Button>}
          {team && can(P.attendance.create) && <Button onClick={() => setForm({ mode: 'create', employeeId: pinned })}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>

      {showTabs && (
        <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as AttendanceView); selection.clear(); }} className="mb-3">
          <TabsList look="sub" aria-label="Attendances view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}

      {mayValidate && (
        <p className="mb-3 text-xs text-text-soft">
          <strong className="font-semibold text-foreground">Confirm</strong> means the day's hours are correct. Overtime is not decided here: use Attendance Requests › Overtime Requests.
        </p>
      )}

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} />

      <div className="rounded-md bg-card p-2 shadow-card">
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          {mayValidate ? (
            <SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear}>
              <Button size="sm" className="h-[34px]" disabled={mutations.validate.isPending} onClick={() => setConfirm({ kind: 'lock', ids: selection.picked })}>Confirm Days</Button>
            </SelectionBar>
          ) : <span />}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick filters">
            {ATTENDANCE_QUICK_FILTERS.map((quick) => {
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
            columns={ATTENDANCE_COLUMNS} rowAccent={attendanceAccent} rowActions={actions} actionsWidth={actionsWidth} onRowClick={(row) => setViewing(row.id)}
            selection={mayValidate ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee.name } : undefined}
            empty={<EmptyState title="No attendance found">{chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}</EmptyState>}
          />
        )}
        {total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Attendances" sections={sections} values={filterValues} onApply={applyFilters} />
      <AttendanceDetailDialog dayId={viewing} dayIds={rows.map((row) => row.id)} onNavigate={setViewing} onClose={() => setViewing(null)} onEdit={setForm}
        onAsk={(day) => { setViewing(null); setDayForm({ mode: 'create', day }); }} onReview={() => { setViewing(null); reviewRequest(); }} />
      <DayRequestDialog target={dayForm} onClose={() => setDayForm(null)} />
      <RequestFormDialog target={overtimeForm} onClose={() => setOvertimeForm(null)} />
      <SessionFormDialog target={form} onClose={() => setForm(null)} />
      <ConfirmDialog open={!!confirm} title={confirm?.kind === 'lock' ? 'Confirm and lock?' : undefined}
        message={confirm?.kind === 'lock' ? <LockMessage count={confirm.ids.length} /> : confirm ? `Delete the attendance of ${confirm.row.employee.name} on ${confirm.row.attendance_date}? Its check-ins and check-outs are removed too.` : ''}
        confirmLabel={confirm?.kind === 'lock' ? 'Yes, Confirm' : 'Delete'} busy={mutations.remove.isPending || mutations.validate.isPending}
        onConfirm={() => (confirm?.kind === 'lock' ? lock() : remove())} onOpenChange={(open) => !open && setConfirm(null)} />
    </div>
  );
}
