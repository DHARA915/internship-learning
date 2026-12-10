import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, ListFilter, SquarePen, SquarePlus, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceRequestMutations, useAttendanceRequests } from '@/hooks/queries/attendance/useAttendanceRequests';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Tabs, TabCount, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
import { DataTable, RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { FilterDrawer, AppliedFilters, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { REQUEST_PRIMARY_COLUMN, STATUS_ORDER, STATUS_STYLE, requestColumns } from '../constants/request.columns';
import { lockedFilterValues, lookupsForView, withLocked, withoutLocked } from '../../../shared/workInfoFilters';
import { PageTitle } from '../../../shared/PageTitle';
import { requestFilterSections } from '../constants/request.filters';
import { RequestFormDialog, type RequestFormTarget } from '../components/RequestFormDialog';
import { DayRequestDialog, type DayRequestTarget } from '../components/DayRequestDialog';
import { RejectDialog } from '../components/RejectDialog';
import { AttendanceRequestDetailDialog } from '../components/RequestDetailDialog';
import type { AttendanceRequest, RequestFilters, RequestTab, RequestView } from '../types/request.types';

const VIEW_LABEL: Record<RequestView, string> = { own: 'My Requests', team: 'Requests to Decide' };
const TAB_LABEL: Record<RequestTab, string> = { attendance: 'Attendance Requests', overtime: 'Overtime Requests' };
const TABS: RequestTab[] = ['attendance', 'overtime'];
/** What each tab lists: time changes and confirmations together, or overtime. */
const TAB_KINDS: Record<RequestTab, string> = { attendance: 'attendance,confirmation', overtime: 'overtime' };
const APPROVE_MESSAGE = { attendance: 'Are you sure you want to approve this request? A time change updates the check-in / check-out, and the day becomes Confirmed either way.', overtime: 'Are you sure you want to approve this overtime request? The approved hours are saved on the day.' } as const;
type Confirm = { kind: 'delete' | 'approve'; ids: number[]; message: string } | null;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * /attendance/attendance-requests (Horilla "Attendance Requests"). Two tabs keep the kinds apart:
 *  - Attendance Requests: a time change (the day's check-in / check-out) or a confirmation (a Pending day, with the reason it is right);
 *  - Overtime Requests: extra hours of a day.
 * Inside each, "My Requests": the employee raises, edits and deletes their own; "Requests to Decide": managers and HR approve or
 * reject the team's (never their own; overtime also needs the overtime approval, a confirmation the confirm permission). An approved
 * time change or confirmation makes the day Confirmed. Super Admin has no employee record and decides everyone's.
 */
export default function AttendanceRequestsPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const { can, scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: on your own profile it works exactly like this page; on someone else's it lists only that employee's requests.
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const [searchParams] = useSearchParams();
  const [chosenTab, setChosenTab] = useState<RequestTab>(searchParams.get('kind') === 'overtime' ? 'overtime' : 'attendance');
  const tab = chosenTab;
  const mayOwn = pinned === undefined && can(P.attendanceRequest.view) && employeeId !== null;
  const reachesOthers = ![null, 'own'].includes(scopeOf(P.attendanceRequest.view));
  const mayDecide = (requestTab: RequestTab) => can(P.attendanceRequest.approve) && reachesOthers && (requestTab === 'attendance' || can(P.attendance.approveOvertime));
  const mayTeam = pinned !== undefined ? reaches(P.attendanceRequest.view, pinned) : mayDecide(tab);
  const views: RequestView[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosenView, setChosenView] = useState<RequestView>(searchParams.get('view') === 'team' && mayTeam ? 'team' : (views[0] ?? 'own'));
  const view: RequestView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const team = view === 'team';

  const [filters, setFilters] = useState<RequestFilters>({});
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [form, setForm] = useState<RequestFormTarget>(null);
  const [dayForm, setDayForm] = useState<DayRequestTarget>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [rejecting, setRejecting] = useState<number[] | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);

  const params = useMemo(() => ({ ...filters, ...(pinned !== undefined && { employee_id: String(pinned) }), kind: filters.kind || TAB_KINDS[tab], name_or_badge: search || filters.name_or_badge || undefined, view, page, per_page: perPage }), [filters, pinned, tab, search, view, page, perPage]);
  useEffect(() => setPage(1), [filters, search, perPage, view, tab]);
  const list = useAttendanceRequests(params, views.length > 0);
  const waitingAttendance = useAttendanceRequests({ view: 'team', kind: TAB_KINDS.attendance, status: 'requested', ...(pinned !== undefined && { employee_id: String(pinned) }), page: 1, per_page: 1 }, mayDecide('attendance') && (pinned === undefined || mayTeam));
  const waitingOvertime = useAttendanceRequests({ view: 'team', kind: TAB_KINDS.overtime, status: 'requested', ...(pinned !== undefined && { employee_id: String(pinned) }), page: 1, per_page: 1 }, mayDecide('overtime') && (pinned === undefined || mayTeam));
  const waiting: Record<RequestTab, number> = { attendance: waitingAttendance.data?.total ?? 0, overtime: waitingOvertime.data?.total ?? 0 };
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: lookups } = useScopedLookups(P.attendanceRequest.view);
  const mutations = useAttendanceRequestMutations();

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selection = useRowSelection(rows, (row) => team && row.can.approve);
  const sections = useMemo(() => requestFilterSections(lookupsForView(lookups, team, employeeId), tab, pinned !== undefined), [lookups, tab, team, employeeId, pinned]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const locked = lockedFilterValues(lookups, team, employeeId);

  const applyFilters = (values: FilterValues) => {
    const { name_or_badge: name = '', ...rest } = withoutLocked(values, locked);
    setFilters(rest as RequestFilters);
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
      return next as RequestFilters;
    });
  };
  const clearAll = () => applyFilters({});
  const toggleStatus = (status: string) => setFilters((previousFilters) => (previousFilters.status === status ? (({ status: _status, ...rest }) => rest)(previousFilters) : { ...previousFilters, status }));

  const noun = tab === 'overtime' ? 'Overtime request' : 'Request';
  const fail = (error: Error) => toast.error(error.message);
  const report = (decision: 'approved' | 'rejected') => (result: { done: number; skipped: { id: number; reason: string }[] }) => {
    if (result.done) toast.success(`${plural(result.done, 'request')} ${decision}.`);
    if (result.skipped.length) toast.warning(`${plural(result.skipped.length, 'request')} skipped: ${result.skipped[0]!.reason}`);
    selection.clear();
  };
  const approve = (ids: number[]) => ids.length === 1
    ? mutations.decide.mutate({ id: ids[0]!, decision: 'approve' }, { onSuccess: () => toast.success(`${noun} approved.`), onError: fail, onSettled: () => setConfirm(null) })
    : mutations.bulk.mutate({ decision: 'approve', ids }, { onSuccess: report('approved'), onError: fail, onSettled: () => setConfirm(null) });
  const reject = (reason: string) => {
    const ids = rejecting ?? [];
    if (ids.length === 1) mutations.decide.mutate({ id: ids[0]!, decision: 'reject', reason }, { onSuccess: () => toast.success(`${noun} rejected.`), onError: fail, onSettled: () => setRejecting(null) });
    else mutations.bulk.mutate({ decision: 'reject', ids, reason }, { onSuccess: report('rejected'), onError: fail, onSettled: () => setRejecting(null) });
  };
  const remove = () => {
    if (confirm?.kind !== 'delete') return;
    mutations.remove.mutate(confirm.ids[0]!, { onSuccess: () => toast.success(`${noun} deleted.`), onError: fail, onSettled: () => setConfirm(null) });
  };
  const askApprove = (ids: number[]) => setConfirm({ kind: 'approve', ids, message: ids.length === 1 ? APPROVE_MESSAGE[tab] : `Are you sure you want to approve these ${ids.length} requests? ${tab === 'overtime' ? 'The approved hours are saved on the days.' : 'The days become Confirmed.'}` });

  // The same row actions as the other request lists (Work Type, Shift): View, then Approve and Reject for someone who may decide it, then Edit and
  // Delete for your own. Each keeps one column (an empty slot where a row has no such action), so the icons of every row line up.
  const slots = { approve: rows.some((row) => row.can.approve), reject: rows.some((row) => row.can.reject), edit: rows.some((row) => row.can.edit), remove: rows.some((row) => row.can.delete) };
  const actionsWidth = 20 + (1 + Object.values(slots).filter(Boolean).length) * 32;
  const actions = (row: AttendanceRequest) => (
    <>
      <RowActionButton label="View" onClick={() => setViewing(row.id)}><Eye /></RowActionButton>
      {slots.approve && (row.can.approve ? <RowActionButton tone="success" label="Approve" onClick={() => askApprove([row.id])}><Check /></RowActionButton> : <RowActionSpacer />)}
      {slots.reject && (row.can.reject ? <RowActionButton tone="danger" label="Reject" onClick={() => setRejecting([row.id])}><X /></RowActionButton> : <RowActionSpacer />)}
      {slots.edit && (row.can.edit ? <RowActionButton label="Edit" onClick={() => (row.kind === 'overtime' ? setForm({ mode: 'edit', row }) : setDayForm({ mode: 'edit', row }))}><SquarePen /></RowActionButton> : <RowActionSpacer />)}
      {slots.remove && (row.can.delete ? <RowActionButton tone="danger" label="Delete" onClick={() => setConfirm({ kind: 'delete', ids: [row.id], message: `Are you sure you want to delete this ${tab === 'overtime' ? 'overtime request' : 'request'}?` })}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
    </>
  );
  const viewed = viewing === null ? null : (rows.find((row) => row.id === viewing) ?? null);

  return (
    <div>
      {!embedded && <PageTitle value="Attendance Requests" />}
      <div className={cn('flex flex-wrap items-center justify-between gap-3', embedded ? 'mb-3' : 'mb-6')}>
        {!embedded ? <h1 className="text-lg font-semibold">Attendance Requests</h1> : <span />}
        <div className="flex flex-wrap items-center gap-2">
          {pinned === undefined && <SearchInput value={searchText} onChange={setSearchText} />}
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {pinned === undefined && can(P.attendanceRequest.create) && employeeId !== null && <Button onClick={() => (tab === 'overtime' ? setForm({ mode: 'create' }) : setDayForm({ mode: 'create' }))}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>

      {/* Two main tabs: the kind of request. Whose requests (mine / to decide) is a switch inside the list below. */}
      <Tabs value={tab} onValueChange={(tabValue) => { setChosenTab(tabValue as RequestTab); setFilters(({ kind: _kind, ...rest }) => rest); selection.clear(); }} className="mb-4">
        <TabsList look="pill" aria-label="Request type">
          {TABS.map((tabKind) => (
            <TabsTrigger key={tabKind} value={tabKind} look="pill" className="group gap-2.5 px-5 py-2 text-sm font-medium">
              {TAB_LABEL[tabKind]}
              {waiting[tabKind] > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-white group-data-[state=active]:bg-white group-data-[state=active]:text-primary" aria-label={`${waiting[tabKind]} waiting`}>
                  {waiting[tabKind]}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} />

      <div className="rounded-md bg-card p-2 shadow-card">
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-3">
          {views.length > 1 ? (
            <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as RequestView); selection.clear(); }}>
              <TabsList look="box" aria-label={`${TAB_LABEL[tab]} list`} className="rounded-md border border-border bg-muted/60 p-1">
                {views.map((tabView) => (
                  <TabsTrigger key={tabView} value={tabView} look="box" className="gap-2 rounded-[5px] border-transparent bg-transparent px-3.5 py-1.5 text-[13px] data-[state=active]:bg-card data-[state=active]:shadow-sm">
                    {VIEW_LABEL[tabView]}
                    {tabView === 'team' && waiting[tab] > 0 && <TabCount value={waiting[tab]} />}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ) : <span />}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {STATUS_ORDER.map((status) => (
              <Button key={status} variant="outline" size="sm" aria-pressed={filters.status === status} onClick={() => toggleStatus(status)}
                className={cn('h-[34px] px-4', filters.status === status && 'border-primary text-primary')}>
                <span className={cn('size-3 rounded-full', STATUS_STYLE[status].dot)} /> {STATUS_STYLE[status].label}
              </Button>
            ))}
          </div>
        </div>
        {team && (
          <div className="mx-1 mb-3">
            <SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear}>
              <Button size="sm" className="h-[34px]" disabled={mutations.bulk.isPending} onClick={() => askApprove(selection.picked)}>Approve Selected</Button>
              <Button size="sm" variant="destructive" className="h-[34px]" disabled={mutations.bulk.isPending} onClick={() => setRejecting(selection.picked)}>Reject Selected</Button>
            </SelectionBar>
          </div>
        )}
        {list.isError ? (
          <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
        ) : (
          <DataTable<AttendanceRequest>
            rows={rows} loading={list.isPending} primaryColumn={REQUEST_PRIMARY_COLUMN} columns={requestColumns(tab)} rowAccent={(row) => STATUS_STYLE[row.status].edge}
            rowActions={actions} actionsWidth={actionsWidth} onRowClick={(row) => setViewing(row.id)}
            selection={team ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee.name } : undefined}
            empty={<EmptyState title={tab === 'overtime' ? 'No overtime requests found' : 'No attendance requests found'}>{chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}</EmptyState>}
          />
        )}
        {total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
      </div>

      {/* The drawer keeps its own copy of the values, so it starts again when the locked ones (the person's own name and department) arrive. */}
      <FilterDrawer key={Object.values(locked).join('-')} open={filterOpen} onOpenChange={setFilterOpen} title="Filter Attendance Requests" sections={sections} values={withLocked(filterValues, locked)} onApply={applyFilters} />
      <AttendanceRequestDetailDialog row={viewed} rows={rows} onNavigate={(row) => setViewing(row.id)} onClose={() => setViewing(null)}
        onApprove={(row) => askApprove([row.id])} onReject={(row) => setRejecting([row.id])}
        onEdit={(row) => { setViewing(null); if (row.kind === 'overtime') setForm({ mode: 'edit', row }); else setDayForm({ mode: 'edit', row }); }}
        onDelete={(row) => setConfirm({ kind: 'delete', ids: [row.id], message: `Are you sure you want to delete this ${row.kind === 'overtime' ? 'overtime request' : 'request'}?` })} />
      <RequestFormDialog target={form} onClose={() => setForm(null)} />
      <DayRequestDialog target={dayForm} onClose={() => setDayForm(null)} />
      <RejectDialog open={!!rejecting} count={rejecting?.length ?? 0} busy={mutations.decide.isPending || mutations.bulk.isPending} onSubmit={reject} onClose={() => setRejecting(null)} />
      <ConfirmDialog open={!!confirm} message={confirm?.message ?? ''} confirmLabel={confirm?.kind === 'delete' ? 'Delete' : 'Yes, Approve'} busy={mutations.remove.isPending || mutations.decide.isPending || mutations.bulk.isPending}
        onConfirm={() => (confirm?.kind === 'delete' ? remove() : confirm && approve(confirm.ids))} onOpenChange={(open) => !open && setConfirm(null)} />
    </div>
  );
}
