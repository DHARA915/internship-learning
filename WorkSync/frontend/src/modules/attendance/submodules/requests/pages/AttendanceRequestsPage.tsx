import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, SquareCheck, SquarePen, SquareX, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceRequestMutations, useAttendanceRequests } from '@/hooks/queries/attendance/useAttendanceRequests';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { ActionDialog } from '@/components/common/ActionDialog';
import { Tabs, TabCount, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pagination } from '@/components/common/Pagination';
import { SelectionBar } from '@/components/common/SelectionBar';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { REQUEST_PRIMARY_COLUMN, STATUS_ORDER, statusLook, requestColumns } from '../constants/request.columns';
import { STATE_LOOK } from '@/components/common/stateColors';
import { lookupsForView } from '@/utils/people';
import { requestFilterSections } from '../constants/request.filters';
import { RequestFormDialog, type RequestFormTarget } from '../components/RequestFormDialog';
import { DayRequestDialog, type DayRequestTarget } from '../components/DayRequestDialog';
import { rejectPrompt } from '@/components/common/actionText';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { attendanceRequestDetail } from '../constants/request.detail';
import type { AttendanceRequest, RequestFilters, RequestTab, RequestView } from '../types/request.types';
import { Badge } from '@/components/ui/badge';
import { plural } from '@/utils/plural';
import { useListValue } from '@/hooks/store/useListValue';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { useFirstPageOnChange } from '@/hooks/common/useListFilters';

const VIEW_LABEL: Record<RequestView, string> = { own: 'My Requests', team: 'Requests to Decide' };
const TAB_LABEL: Record<RequestTab, string> = { attendance: 'Attendance Requests', overtime: 'Overtime Requests' };
const TABS: RequestTab[] = ['attendance', 'overtime'];
/** What each tab lists: time changes and confirmations together, or overtime. */
const TAB_KINDS: Record<RequestTab, string> = { attendance: 'attendance,confirmation', overtime: 'overtime' };
const APPROVE_MESSAGE = { attendance: 'Are you sure you want to approve this request? A time change updates the check-in / check-out, and the day becomes Confirmed either way.', overtime: 'Are you sure you want to approve this overtime request? The approved hours are saved on the day.' } as const;
type Confirm = { kind: 'delete' | 'approve'; ids: number[]; message: string } | null;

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
  const listKey = embedded ? `attendance.attendance-requests.profile.${profileOf}` : 'attendance.attendance-requests';
  const [chosenTab, setChosenTab] = useListValue<RequestTab>(listKey, 'kindTab', 'attendance');
  const tab = chosenTab;
  const mayOwn = pinned === undefined && can(P.attendanceRequest.view) && employeeId !== null;
  const reachesOthers = ![null, 'own'].includes(scopeOf(P.attendanceRequest.view));
  const mayDecide = (requestTab: RequestTab) => can(P.attendanceRequest.approve) && reachesOthers && (requestTab === 'attendance' || can(P.attendance.approveOvertime));
  const mayTeam = pinned !== undefined ? reaches(P.attendanceRequest.view, pinned) : mayDecide(tab);
  const views: RequestView[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosenView, setChosenView] = useListValue<RequestView>(listKey, 'tab', views[0] ?? 'own');
  // A dashboard link (?kind=overtime, ?view=team) is a request to see exactly that, so it replaces what the list had kept.
  useEffect(() => {
    if (searchParams.get('kind') === 'overtime') setChosenTab('overtime');
    if (searchParams.get('view') === 'team' && mayTeam) setChosenView('team');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const view: RequestView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const team = view === 'team';

  const [filters, setFilters] = useListValue<RequestFilters>(listKey, 'filters', {});
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useListValue<number>(listKey, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(listKey, 'perPage', DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [form, setForm] = useState<RequestFormTarget>(null);
  const [dayForm, setDayForm] = useState<DayRequestTarget>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [rejecting, setRejecting] = useState<number[] | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);

  const params = useMemo(() => ({ ...filters, ...(pinned !== undefined && { employee_id: String(pinned) }), kind: filters.kind || TAB_KINDS[tab], name_or_badge: search || filters.name_or_badge || undefined, view, page, per_page: perPage }), [filters, pinned, tab, search, view, page, perPage]);
  useFirstPageOnChange(setPage, JSON.stringify([filters, search, perPage, view, tab]));
  const list = useAttendanceRequests(params, views.length > 0);
  const waitingAttendance = useAttendanceRequests({ view: 'team', kind: TAB_KINDS.attendance, status: 'requested', ...(pinned !== undefined && { employee_id: String(pinned) }), page: 1, per_page: 1 }, mayDecide('attendance') && (pinned === undefined || mayTeam));
  const waitingOvertime = useAttendanceRequests({ view: 'team', kind: TAB_KINDS.overtime, status: 'requested', ...(pinned !== undefined && { employee_id: String(pinned) }), page: 1, per_page: 1 }, mayDecide('overtime') && (pinned === undefined || mayTeam));
  const waiting: Record<RequestTab, number> = { attendance: waitingAttendance.data?.total ?? 0, overtime: waitingOvertime.data?.total ?? 0 };
  const { data: lookups } = useScopedLookups(P.attendanceRequest.view);
  const mutations = useAttendanceRequestMutations();

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selection = useRowSelection(rows, (row) => team && row.can.approve);
  const sections = useMemo(() => requestFilterSections(lookupsForView(lookups, team, employeeId), tab, pinned !== undefined), [lookups, tab, team, employeeId, pinned]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);

  const applyFilters = (values: FilterValues) => {
    const { name_or_badge: name = '', ...rest } = values;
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

  const statusChips: QuickFilter[] = STATUS_ORDER.map((status) => ({ key: 'status', value: status, label: statusLook(status, tab).label, dot: STATE_LOOK[statusLook(status, tab).state].dot }));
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
    <ListPage<AttendanceRequest>
      live={{ topic: LIVE_TOPICS.attendance, queryKey: queryKeys.attendance.all }} title="Attendance Requests" embedded={embedded} columnsKey={`attendance.requests.${tab}`}
      searchText={searchText} onSearch={pinned === undefined ? setSearchText : undefined} onOpenFilter={() => setFilterOpen(true)} filters={chips} onRemoveFilter={removeFilter} onClearFilters={clearAll}
      createLabel="Create" onCreate={pinned === undefined && can(P.attendanceRequest.create) && employeeId !== null ? () => (tab === 'overtime' ? setForm({ mode: 'create' }) : setDayForm({ mode: 'create' })) : undefined}
      tabs={(
        <Tabs value={tab} onValueChange={(tabValue) => { setChosenTab(tabValue as RequestTab); setFilters(({ kind: _kind, ...rest }) => rest); selection.clear(); }} className="mb-4">
          <TabsList look="pill" aria-label="Request type">
            {TABS.map((tabKind) => (
              <TabsTrigger key={tabKind} value={tabKind} look="pill" className="group gap-2.5 px-5 py-2 text-sm font-medium">
                {TAB_LABEL[tabKind]}
                {waiting[tabKind] > 0 && (
                  <Badge tone="primary" size="dot" className="group-data-[state=active]:bg-white group-data-[state=active]:text-primary" aria-label={`${waiting[tabKind]} waiting`}>
                    {waiting[tabKind]}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      viewSwitch={views.length > 1 ? (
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
      ) : undefined}
      quickFilters={<QuickFilters label="Status" items={statusChips} values={filters as Record<string, string | undefined>} onToggle={(_key, value) => toggleStatus(value)} />}
      toolbar={team && (
        <BulkActionsMenu actions={[
          { label: 'Approve Selected', icon: <SquareCheck className="size-4" />, disabled: !selection.picked.length || mutations.bulk.isPending, onSelect: () => askApprove(selection.picked) },
          { label: 'Reject Selected', icon: <SquareX className="size-4" />, tone: 'danger', disabled: !selection.picked.length || mutations.bulk.isPending, onSelect: () => setRejecting(selection.picked) },
        ]} />
      )}
      selectionBar={team && <SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={REQUEST_PRIMARY_COLUMN} columns={requestColumns(tab)} rowAccent={(row) => STATE_LOOK[statusLook(row.status, row.kind).state].edge}
      rowActions={actions} actionsWidth={actionsWidth} onRowClick={(row) => setViewing(row.id)}
      selection={team ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee.name } : undefined}
      emptyTitle={tab === 'overtime' ? 'No overtime requests found' : 'No attendance requests found'}
      pagination={total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Attendance Requests" sections={sections} values={filterValues} onApply={applyFilters} />
      {viewed && (
        <RecordDetailDialog onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          {...attendanceRequestDetail(viewed, {
            onApprove: (row) => askApprove([row.id]), onReject: (row) => setRejecting([row.id]),
            onEdit: (row) => { setViewing(null); if (row.kind === 'overtime') setForm({ mode: 'edit', row }); else setDayForm({ mode: 'edit', row }); },
            onDelete: (row) => setConfirm({ kind: 'delete', ids: [row.id], message: `Are you sure you want to delete this ${row.kind === 'overtime' ? 'overtime request' : 'request'}?` }),
          })} />
      )}
      <RequestFormDialog target={form} onClose={() => setForm(null)} />
      <DayRequestDialog target={dayForm} onClose={() => setDayForm(null)} />
      <ActionDialog open={!!rejecting} {...rejectPrompt(rejecting?.length ?? 0)} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={mutations.decide.isPending || mutations.bulk.isPending}
        onConfirm={reject} onOpenChange={(open) => !open && setRejecting(null)} />
      <ActionDialog open={!!confirm} message={confirm?.message ?? ''} confirmLabel={confirm?.kind === 'delete' ? 'Delete' : 'Yes, Approve'} busy={mutations.remove.isPending || mutations.decide.isPending || mutations.bulk.isPending}
        onConfirm={() => (confirm?.kind === 'delete' ? remove() : confirm && approve(confirm.ids))} onOpenChange={(open) => !open && setConfirm(null)} />
    </ListPage>
  );
}
