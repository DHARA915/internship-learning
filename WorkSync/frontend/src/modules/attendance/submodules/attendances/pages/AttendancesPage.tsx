import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { AlarmClockCheck, AlarmClockOff, AlarmClockPlus, Check, Eye, ListFilter, MessageCircleQuestion, SquarePen, SquarePlus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceMutations, useAttendances } from '@/hooks/queries/attendance/useAttendances';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { STATE_LOOK } from '../../../shared/stateColors';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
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
import { useAttendanceRequest, useAttendanceRequestMutations } from '@/hooks/queries/attendance/useAttendanceRequests';
import { useRequestDecision } from '../../requests/hooks/useRequestDecision';
import { OpenRequestDialog } from '../../requests/components/OpenRequestDialog';
import { DayRequestDialog, type DayRequestTarget } from '../../requests/components/DayRequestDialog';
import type { AttendanceDay, AttendanceFilters, AttendanceView } from '../types/attendance.types';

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
  useEffect(() => setPage(1), [filters, search, perPage, view]);
  const list = useAttendances(params, views.length > 0);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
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
    <div>
      {!embedded && <PageTitle value={title} />}
      <div className={cn('flex flex-wrap items-center justify-between gap-3', embedded ? 'mb-3' : 'mb-6')}>
        {!embedded ? <h1 className="text-lg font-semibold">{title}</h1> : <span />}
        <div className="flex flex-wrap items-center gap-2">
          {pinned === undefined && <SearchInput value={searchText} onChange={setSearchText} />}
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {team && can(P.attendance.export) && <Button variant="outline" onClick={() => attendanceService.exportCsv({ ...params, view: 'team' })}>Export</Button>}
          {team && can(P.attendance.create) && <Button onClick={() => setForm({ mode: 'create', employeeId: pinned })}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>

      {showTabs && (
        <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as AttendanceView); }} className="mb-3">
          <TabsList look="sub" aria-label="Attendances view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}

      {team && (
        <p className="mb-3 text-xs text-text-soft">
          A Pending day is confirmed when its employee asks and you approve the request: use the green <strong className="font-semibold text-foreground">Approve</strong> and red <strong className="font-semibold text-foreground">Reject</strong> icons on the row.
          Overtime is decided from its own request the same way.
        </p>
      )}

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} />

      <div className="rounded-md bg-card p-2 shadow-card">
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          <span />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick filters">
            {ATTENDANCE_QUICK_FILTERS.filter((quick) => quick.key !== 'waiting' || mayDecide).map((quick) => {
              const active = (filters as Record<string, string | undefined>)[quick.key] === quick.value;
              return (
                <Button key={`${quick.key}-${quick.value}`} variant="outline" size="sm" aria-pressed={active} onClick={() => toggleQuick(quick.key, quick.value)}
                  className={cn('h-[34px] px-4', 'state' in quick && STATE_LOOK[quick.state].text, active && ('state' in quick ? STATE_LOOK[quick.state].chip : 'border-primary text-primary'))}>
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
            empty={<EmptyState title="No attendance found">{chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}</EmptyState>}
          />
        )}
        {total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Attendances" sections={sections} values={filterValues} onApply={applyFilters} />
      <AttendanceDetailDialog dayId={viewing} dayIds={rows.map((row) => row.id)} onNavigate={setViewing} onClose={() => setViewing(null)} onEdit={setForm}
        onAsk={(day) => { setViewing(null); setDayForm({ mode: 'create', day }); }}
        onApplyOvertime={(day) => { setViewing(null); setOvertimeForm({ mode: 'create', date: day.attendance_date }); }}
        onEditOvertime={(request) => { setViewing(null); setOvertimeForm({ mode: 'edit', row: request }); }} onReview={(requestId) => { setViewing(null); setOpenRequest(requestId); }} />
      <OpenRequestDialog requestId={openRequest} onClose={() => setOpenRequest(null)} />
      <DayRequestDialog target={dayForm} onClose={() => setDayForm(null)} />
      <RequestFormDialog target={editOvertime !== null && editing.data?.id === editOvertime ? { mode: 'edit', row: editing.data } : overtimeForm} onClose={() => { setOvertimeForm(null); setEditOvertime(null); }} />
      {decision.dialogs}
      <SessionFormDialog target={form} onClose={() => setForm(null)} />
      <ConfirmDialog open={!!confirm} message={confirm?.kind === 'deleteOvertime' ? `Are you sure you want to delete the overtime request of ${confirm.row.employee.name} for ${confirm.row.attendance_date}?` : confirm ? `Delete the attendance of ${confirm.row.employee.name} on ${confirm.row.attendance_date}? Its check-ins and check-outs are removed too.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending || requestMutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setConfirm(null)} />
    </div>
  );
}
