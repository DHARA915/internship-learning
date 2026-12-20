import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { AlarmClockCheck, AlarmClockOff, AlarmClockPlus, Check, Eye, MessageCircleQuestion, SquarePen, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceDay, useAttendanceMutations, useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { STATE_LOOK } from '@/components/common/stateColors';
import { QuickFilters } from '@/components/common/QuickFilters';
import { Pagination } from '@/components/common/Pagination';
import { ListPage } from '@/components/common/ListPage';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ATTENDANCE_COLUMNS, ATTENDANCE_PRIMARY_COLUMN, ATTENDANCE_QUICK_FILTERS, attendanceAccent } from '../constants/attendance.columns';
import { lookupsForView } from '@/utils/people';
import { attendanceFilterSections } from '../constants/attendance.filters';
import { attendanceService } from '../services/attendance.service';
import { AttendanceDayBody } from '../components/AttendanceDayBody';
import { attendanceDayActions, attendanceDayFacts, attendanceDayTitle } from '../constants/attendance.detail';
import { SessionFormDialog, type SessionFormTarget } from '../components/SessionFormDialog';
import { RequestFormDialog, type RequestFormTarget } from '../../requests/components/RequestFormDialog';
import { useAttendanceRequest, useAttendanceRequestMutations } from '@/hooks/queries/attendance/useAttendanceRequests';
import { useRequestDecision } from '../../requests/hooks/useRequestDecision';
import { OpenRequestDialog } from '../../requests/components/OpenRequestDialog';
import { DayRequestDialog, type DayRequestTarget } from '../../requests/components/DayRequestDialog';
import type { AttendanceDay, AttendanceFilters, AttendanceView } from '../types/attendance.types';
import { useListValue } from '@/hooks/store/useListValue';
import { useFirstPageOnChange } from '@/hooks/common/useListFilters';

/** The icons of a day row, left to right (each one a column of its own, so all rows line up). */
const ROW_SLOTS = ['ask', 'askReject', 'overtime', 'overtimeReject', 'overtimeDelete', 'remove'] as const;
type RowSlot = (typeof ROW_SLOTS)[number];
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
  const listKey = embedded ? `attendance.attendances.profile.${profileOf}` : 'attendance.attendances';
  const [chosenView, setChosenView] = useListValue<AttendanceView>(listKey, 'tab', views[0] ?? 'own');
  const view: AttendanceView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const showTabs = views.length > 1;
  const title = showTabs || view === 'team' ? 'Attendances' : 'My Attendances';

  const [filters, setFilters] = useListValue<AttendanceFilters>(listKey, 'filters', {});
  // The dashboard's link is a request to see exactly those days, so it replaces what the list had kept.
  useEffect(() => {
    if (!fromDashboard || !mayTeam) return;
    setChosenView('team');
    setFilters({ is_validated: 'false' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText, 300);
  const [page, setPage] = useListValue<number>(listKey, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(listKey, 'perPage', DEFAULT_PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const viewedDay = useAttendanceDay(viewing ?? undefined);
  const [form, setForm] = useState<SessionFormTarget>(null);
  const [dayForm, setDayForm] = useState<DayRequestTarget>(null);
  const [overtimeForm, setOvertimeForm] = useState<RequestFormTarget>(null);
  const [confirm, setConfirm] = useState<{ kind: 'delete'; row: AttendanceDay } | { kind: 'deleteOvertime'; requestId: number; row: AttendanceDay } | null>(null);
  const [openRequest, setOpenRequest] = useState<number | null>(null);
  // The overtime request being changed from a row: fetched by id, then shown in the same form as in Attendance Requests.
  const [editOvertime, setEditOvertime] = useState<number | null>(null);
  const editing = useAttendanceRequest(editOvertime);
  const decision = useRequestDecision();
  const requestMutations = useAttendanceRequestMutations();

  // "Request Waiting" is only for those who decide requests (Approve / Reject are on the row); "OT Approved" is for everyone.
  const mayDecide = view === 'team' && (can(P.attendanceRequest.approve) || can(P.attendance.approveOvertime));
  const params = useMemo(() => ({ ...filters, ...(pinned !== undefined && { employee_id: String(pinned) }), name_or_badge: search || filters.name_or_badge || undefined, view, page, per_page: perPage }), [filters, pinned, search, view, page, perPage]);
  useFirstPageOnChange(setPage, JSON.stringify([filters, search, perPage, view]));
  const list = useAttendances(params, views.length > 0);
  const { data: lookups } = useScopedLookups(view === 'own' ? P.myAttendance.view : P.attendance.view);
  const mutations = useAttendanceMutations();

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const sections = useMemo(() => attendanceFilterSections(lookupsForView(lookups, view === 'team', employeeId), pinned !== undefined), [lookups, view, employeeId, pinned]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, name_or_badge: searchText || filters.name_or_badge }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const team = view === 'team';

  const applyFilters = (values: FilterValues) => {
    const { name_or_badge: name = '', ...rest } = values;
    setFilters(rest as AttendanceFilters);
    setSearchText(name);
    setFilterOpen(false);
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
  const remove = () => {
    if (confirm?.kind === 'delete') mutations.remove.mutate(confirm.row.id, { onSuccess: () => { toast.success('Attendance deleted.'); setConfirm(null); }, onError: (error) => { fail(error); setConfirm(null); } });
    if (confirm?.kind === 'deleteOvertime') requestMutations.remove.mutate(confirm.requestId, { onSuccess: () => { toast.success('Overtime request deleted.'); setConfirm(null); }, onError: (error) => { fail(error); setConfirm(null); } });
  };

  // The same row actions as the request lists: Approve (green) and Reject (red) decide the employee's waiting request straight from the row
  // ("Are you sure?" first). A day is only confirmed that way. The employee gets Ask, and Apply / Edit / Delete for their overtime request until it is approved.
  // Every action has its own column (an empty slot where a row has none), so all rows line up; a column nobody on this page can use is left out.
  const label = (text: string, row: AttendanceDay) => `${text} for day ${row.attendance_date}`;
  const icon = (row: AttendanceDay): Record<RowSlot, ReactNode> => ({
    ask: row.can.review && row.open_request
      ? <RowActionButton tone="success" label={label('Approve request', row)} onClick={() => decision.askApprove(row.open_request!.id, row.open_request!.kind)}><Check /></RowActionButton>
      : row.can.request && !row.is_validated ? <RowActionButton label={label('Ask to confirm', row)} onClick={() => setDayForm({ mode: 'create', day: row })}><MessageCircleQuestion /></RowActionButton> : null,
    askReject: row.can.review && row.open_request
      ? <RowActionButton tone="danger" label={label('Reject request', row)} onClick={() => decision.askReject(row.open_request!.id, row.open_request!.kind)}><X /></RowActionButton> : null,
    overtime: row.can.review_overtime && row.open_overtime
      ? <RowActionButton tone="success" label={label('Approve overtime request', row)} onClick={() => decision.askApprove(row.open_overtime!.id, 'overtime')}><AlarmClockCheck /></RowActionButton>
      : row.can.request_overtime ? <RowActionButton label={label('Request overtime', row)} onClick={() => setOvertimeForm({ mode: 'create', date: row.attendance_date })}><AlarmClockPlus /></RowActionButton> : null,
    overtimeReject: row.can.review_overtime && row.open_overtime
      ? <RowActionButton tone="danger" label={label('Reject overtime request', row)} onClick={() => decision.askReject(row.open_overtime!.id, 'overtime')}><AlarmClockOff /></RowActionButton>
      : row.can.edit_overtime && row.overtime_request ? <RowActionButton label={label('Edit overtime request', row)} onClick={() => setEditOvertime(row.overtime_request!.id)}><SquarePen /></RowActionButton> : null,
    overtimeDelete: row.can.delete_overtime && row.overtime_request
      ? <RowActionButton tone="danger" label={label('Delete overtime request', row)} onClick={() => setConfirm({ kind: 'deleteOvertime', requestId: row.overtime_request!.id, row })}><Trash2 /></RowActionButton> : null,
    remove: row.can.delete ? <RowActionButton tone="danger" label="Delete" onClick={() => setConfirm({ kind: 'delete', row })}><Trash2 /></RowActionButton> : null,
  });
  const used = ROW_SLOTS.filter((slot) => rows.some((row) => icon(row)[slot]));
  const actionsWidth = 20 + (1 + used.length) * 32;
  const actions = (row: AttendanceDay) => (
    <>
      <RowActionButton label="View" onClick={() => setViewing(row.id)}><Eye /></RowActionButton>
      {used.map((slot) => <Fragment key={slot}>{icon(row)[slot] ?? <RowActionSpacer />}</Fragment>)}
    </>
  );

  return (
    <ListPage<AttendanceDay>
      live={{ topic: LIVE_TOPICS.attendance, queryKey: queryKeys.attendance.all }} title={title} embedded={embedded} columnsKey="attendance.attendances"
      searchText={searchText} onSearch={pinned === undefined ? setSearchText : undefined} onOpenFilter={() => setFilterOpen(true)} filters={chips} onRemoveFilter={removeFilter} onClearFilters={clearAll}
      toolbar={team && can(P.attendance.export) && <Button variant="outline" onClick={() => attendanceService.exportCsv({ ...params, view: 'team' })}>Export</Button>}
      createLabel="Create" onCreate={team && can(P.attendance.create) ? () => setForm({ mode: 'create', employeeId: pinned }) : undefined}
      tabs={(
        <>
          {showTabs && (
            <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as AttendanceView); }} className="mb-3">
              <TabsList look="sub" aria-label="Attendances view">
                {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
              </TabsList>
            </Tabs>
          )}
          {team && (
            <p className="mb-3 text-xs text-text-soft">
              A Pending day is confirmed when its employee asks and you approve the request: use the green <strong className="font-semibold text-foreground">Approve</strong> and red <strong className="font-semibold text-foreground">Reject</strong> icons on the row
              Overtime is decided from its own request the same way.
            </p>
          )}
        </>
      )}
      quickFilters={(
        <QuickFilters values={filters as Record<string, string | undefined>} onToggle={toggleQuick}
          items={ATTENDANCE_QUICK_FILTERS.filter((quick) => quick.key !== 'waiting' || mayDecide).map((quick) => ({ ...quick, text: 'state' in quick ? STATE_LOOK[quick.state].text : undefined }))} />
      )}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={team ? ATTENDANCE_PRIMARY_COLUMN : { ...ATTENDANCE_PRIMARY_COLUMN, width: 200 }} columns={ATTENDANCE_COLUMNS} rowAccent={attendanceAccent} rowActions={actions} actionsWidth={actionsWidth}
      onRowClick={(row) => setViewing(row.id)} emptyTitle="No attendance found"
      pagination={total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Attendances" sections={sections} values={filterValues} onApply={applyFilters} />
      {viewing !== null && (
        <RecordDetailDialog title={attendanceDayTitle(viewedDay.data)} size="lg" layout="stackedFour" onClose={() => setViewing(null)}
          nav={{ ids: rows.map((row) => row.id), current: viewing, onNavigate: setViewing }}
          facts={viewedDay.data && attendanceDayFacts(viewedDay.data)}
          actions={viewedDay.data && (viewedDay.isPlaceholderData ? [] : attendanceDayActions(viewedDay.data, {
            onAsk: (day) => { setViewing(null); setDayForm({ mode: 'create', day }); },
            onApplyOvertime: (day) => { setViewing(null); setOvertimeForm({ mode: 'create', date: day.attendance_date }); },
            onEditOvertime: (request) => { setViewing(null); setOvertimeForm({ mode: 'edit', row: request }); },
            onReview: (requestId) => { setViewing(null); setOpenRequest(requestId); },
          }))}>
          <AttendanceDayBody day={viewedDay.data} isPending={viewedDay.isPending} isError={viewedDay.isError} onEdit={setForm} />
        </RecordDetailDialog>
      )}
      <OpenRequestDialog requestId={openRequest} onClose={() => setOpenRequest(null)} />
      <DayRequestDialog target={dayForm} onClose={() => setDayForm(null)} />
      <RequestFormDialog target={editOvertime !== null && editing.data?.id === editOvertime ? { mode: 'edit', row: editing.data } : overtimeForm} onClose={() => { setOvertimeForm(null); setEditOvertime(null); }} />
      {decision.dialogs}
      <SessionFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!confirm} message={confirm?.kind === 'deleteOvertime' ? `Are you sure you want to delete the overtime request of ${confirm.row.employee.name} for ${confirm.row.attendance_date}?` : confirm ? `Delete the attendance of ${confirm.row.employee.name} on ${confirm.row.attendance_date}? Its check-ins and check-outs are removed too.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending || requestMutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setConfirm(null)} />
    </ListPage>
  );
}
