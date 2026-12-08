import { useMemo, useState, type ReactNode } from 'react';
import { UserCheck, UserX } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { DataTable, RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { ColumnChooser } from '@/components/common/ColumnChooser';
import { AppliedFilters, FilterDrawer, describeFilters, type FilterSection } from '@/components/common/FilterDrawer';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { formatDate } from '@/utils/date';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useShiftRequestMutations, useShiftRequests } from '@/hooks/queries/employee/useShiftRequests';
import { shiftRequestService } from '../services/shiftRequest.service';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { PARTNER_RESPONSE, STATUS_ORDER, STATUS_STYLE, statusBadge } from '../constants/shiftRequest.status';
import { GROUP_BY, shiftRequestFilterSections } from '../constants/shiftRequest.filters';
import type { ShiftRequest, ShiftRequestListParams, ShiftRequestSortKey, ShiftRequestTabKind, ShiftRequestView } from '../types/shiftRequest.types';
import { useRequestList } from '../hooks/useRequestList';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useColumnLayout } from '@/hooks/common/useColumnLayout';
import { useRequestConfirm } from '../hooks/useRequestConfirm';
import { RequestDetailDialog } from './RequestDetailDialog';
import { RequestToolbar } from './RequestToolbar';
import { RequestViewTabs } from './RequestViewTabs';
import { StatusLegend } from './StatusLegend';
import { RequestRowActions, type RequestRowHandlers } from './RequestRowActions';
import { ShiftRequestFormDialog, type ShiftRequestFormTarget } from './ShiftRequestFormDialog';
import { ShiftRequestComments } from './ShiftRequestComments';
import { personLabel } from './personLabel';
import { MyShiftBadge } from './MyShiftBadge';
import { PersonCell, StatusCell } from './requestCells';
import { commentColumn, historyText, requestActionsWidth, statusColumn as sharedStatusColumn, tillText } from './requestColumns';

const P = PERMISSIONS.shiftRequest;
type Row = ShiftRequest;

const VIEW_LABEL: Record<ShiftRequestView, string> = { mine: 'My Requests', received: 'Received Requests', team: 'Team Requests' };
const VIEW_NOTE: Record<ShiftRequestTabKind, Partial<Record<ShiftRequestView, string>>> = {
  requests: { team: 'Shift requests from your team, waiting for your decision.' },
  allocations: {
    mine: 'Swap requests you sent to colleagues.',
    received: 'Colleagues asking to swap shifts with you. Accept or decline each request.',
    team: 'Swap requests from your team that the colleague accepted, waiting for your decision.',
  },
};

const personCell = (p: Row['employee'] | null) => <PersonCell person={p} />;
/** Inside one employee's profile the list is already theirs: drop the Employee / name filters. */
const PINNED_HIDDEN = ['employee_id', 'name_or_badge'];
const forProfile = (sections: FilterSection[]) => sections.map((section) => ({ ...section, fields: section.fields.filter((field) => !PINNED_HIDDEN.includes(field.key)) })).filter((value) => value.fields.length);

/** The colleague's answer to a swap (dot + label). */
const partnerAnswer = (r: Row) => r.partner_response && (
  <span className={cn('flex items-center gap-1.5', PARTNER_RESPONSE[r.partner_response].text)}>
    <span className={cn('size-2 rounded-full', PARTNER_RESPONSE[r.partner_response].dot)} />{PARTNER_RESPONSE[r.partner_response].label}
  </span>
);

/** Status as a badge (swaps: Pending → Accepted → Approved / Rejected, or Declined). */
const statusColumn = sharedStatusColumn<Row>(statusBadge);

/** Horilla shift request "Details" fields: the colleague and their answer (swaps), shifts, dates, status and description. */
const detailFields = (r: Row): [string, ReactNode][] => [
  ...(r.reallocate ? [['Reallocate to', personLabel(r.reallocate)], ['User availability', partnerAnswer(r)]] as [string, ReactNode][] : []),
  ['Requested shift', r.shift_name],
  ['Previous shift', r.previous_shift_name ?? 'None'],
  ['Requested date', formatDate(r.requested_date)],
  ['Requested till', r.is_permanent ? 'Permanent' : formatDate(r.requested_till)],
  ['Status', <StatusCell status={statusBadge(r)} />],
  ['Permanent shift', r.is_permanent ? 'Yes' : 'No'],
  ['Description', r.description],
];

/** Columns hidden until chosen in the column chooser (Horilla's default columns leave them out). */
const HIDDEN_BY_DEFAULT: Record<ShiftRequestTabKind, string[]> = {
  requests: ['description', 'comment', 'history'],
  allocations: ['user_availability', 'description', 'comment', 'history'],
};

/**
 * Employee → Requests → Shift Requests and Shift Allocations (swap requests) — Horilla's toolbar (Search, Filter,
 * Actions, Create), "Select (N)", the status legend (filters by status), status-coloured rows, the column chooser,
 * Group By and Approve / Reject / Duplicate / Edit / Delete per row. What each row allows comes from the server (`can`).
 */
export function ShiftRequestsTab({ tab, kind, employeeId: profileOf }: { tab: RequestTabConfig; kind: ShiftRequestTabKind; employeeId?: number }) {
  // `pinned`: shown inside one employee's profile: only that employee's requests, and new ones are for them.
  const { can, scopeOf, employeeId, reaches, isSelf } = usePermission();
  // On someone else's profile the list is that employee's. On your own profile it works exactly like the page: your requests and, for approvers, the team's.
  const own = profileOf !== undefined && isSelf(profileOf);
  const pinned = own ? undefined : profileOf;
  // Sub tabs for employees: My Requests (manage their own, never approve / reject them), Received Requests (swaps
  // asking them: accept or decline) and, for approvers, Team Requests (decide the others'). Admin (no employee) sees one list.
  const views: ShiftRequestView[] = employeeId === null || pinned !== undefined ? [] : [
    ...(kind === 'allocations' || can(P.approve) ? ['mine' as const] : []),
    ...(kind === 'allocations' ? ['received' as const] : []),
    ...(can(P.approve) ? ['team' as const] : []),
  ];
  const split = views.length > 0;
  const [chosenView, setView] = useState<ShiftRequestView>('mine');
  const view = split ? chosenView : undefined;
  const team = view === 'team';
  /** Team Requests: only actions whose scope reaches other employees; Received Requests: only accept / decline. */
  const forView = (key: string) => (view === 'received' ? false : team ? !['own', null].includes(scopeOf(key)) : can(key));
  // Requests are made and edited only by the employee themselves; approvers decide the team's, they never raise or rewrite them.
  const mineOnly = (key: string) => employeeId !== null && !team && forView(key);
  const allowed = pinned !== undefined
    ? { create: reaches(P.create, pinned) && isSelf(pinned) && view !== 'received', edit: reaches(P.edit, pinned) && isSelf(pinned) && view !== 'received', delete: reaches(P.delete, pinned) && view !== 'received', approve: can(P.approve) && view !== 'received', export: can(P.export) }
    : { create: mineOnly(P.create), edit: mineOnly(P.edit), delete: forView(P.delete), approve: can(P.approve) && (!split || team), export: can(P.export) };
  const { data: lookups } = useEmployeeLookups();
  const m = useShiftRequestMutations();

  const list = useRequestList<ShiftRequestSortKey>('created');
  const params: ShiftRequestListParams = { ...list.serverFilters, ...(pinned !== undefined && !split && { employee_id: String(pinned) }), tab: kind, view, search: list.search || undefined, sort: list.sort.key, order: list.sort.order };
  const query = useShiftRequests(params);
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const sections = useMemo(() => (pinned === undefined ? (x: FilterSection[]) => x : forProfile)(shiftRequestFilterSections(lookups)), [lookups, pinned]);
  const chips = describeFilters(sections, list.filters);
  const sel = useRowSelection(rows);

  // Dialogs.
  const [form, setForm] = useState<ShiftRequestFormTarget>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const shown = viewing ? (rows.find((row) => row.id === viewing.id) ?? viewing) : null;
  const [commentsFor, setCommentsFor] = useState<Row | null>(null);
  const confirm = useRequestConfirm<Row>({
    noun: 'shift request', putBack: 'shift',
    remove: m.remove.mutateAsync, approve: m.approve.mutateAsync, reject: m.reject.mutateAsync,
    bulk: (action, ids) => m.bulk.mutateAsync({ action, ids }),
    // Swaps: the colleague accepts or declines.
    extra: {
      available: { label: 'Accept', run: (r) => m.respond.mutateAsync({ id: r.id, available: true }).then(() => 'You accepted the swap. It now waits for approval.') },
      decline: { label: 'Decline', run: (r) => m.respond.mutateAsync({ id: r.id, available: false }).then(() => 'You declined the swap.') },
    },
    onBulkDone: (ids) => { sel.clear(); if (viewing && ids.includes(viewing.id)) setViewing(null); },
  });
  const respond = (r: Row, available: boolean) => confirm.open({
    kind: available ? 'available' : 'decline', ids: [r.id], row: r,
    message: available
      ? `Accept the shift swap with ${r.employee.name}? You will work the ${r.previous_shift_name ?? 'previous'} shift from ${r.requested_date}${r.is_permanent ? '' : ` till ${r.requested_till}`}, once approved.`
      : `Decline the shift swap with ${r.employee.name}? The request will be canceled.`,
  });

  // Columns: Employee is fixed; the others can be hidden or reordered (saved per user).
  const primaryColumn: DataTableColumn<Row> = { key: 'employee', header: 'Employee', sortKey: 'employee', width: 200, cell: (r) => personCell(r.employee), text: (r) => personLabel(r.employee) };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    ...(kind === 'allocations' ? [
      { key: 'allocated', header: 'Allocated Employee', width: 190, cell: (r: Row) => personCell(r.reallocate), text: (r: Row) => r.reallocate && personLabel(r.reallocate) },
      // Swaps: the status sits next to the colleague, so it never hides under the sticky Actions column.
      statusColumn,
      { key: 'user_availability', header: 'User Availability', width: 160, text: (r: Row) => r.partner_response && PARTNER_RESPONSE[r.partner_response].label, cell: partnerAnswer },
    ] : []),
    { key: 'shift_name', header: 'Requested Shift', width: 150 },
    { key: 'previous_shift_name', header: 'Previous/Current Shift', width: 170 },
    { key: 'requested_date', header: 'Requested Date', sortKey: 'requested_date', width: 140 },
    { key: 'requested_till', header: 'Requested Till', sortKey: 'requested_till', width: 130, text: tillText },
    ...(kind === 'allocations' ? [] : [statusColumn]),
    { key: 'description', header: 'Description', width: 200 },
    commentColumn<Row>(setCommentsFor),
    { key: 'history', header: 'History', width: 220, text: (r: Row) => historyText(r, STATUS_STYLE[r.status].label) },
  ], [kind]);
  const layout = useColumnLayout(allColumns, kind === 'allocations' ? PREFERENCE_KEYS.shiftAllocationColumns : PREFERENCE_KEYS.shiftRequestColumns, HIDDEN_BY_DEFAULT[kind]);

  const handlers: RequestRowHandlers<Row> = {
    onApprove: allowed.approve ? confirm.approve : undefined,
    onReject: allowed.approve ? confirm.reject : undefined,
    onDuplicate: allowed.create ? (r) => { setViewing(null); setForm({ mode: 'duplicate', row: r }); } : undefined,
    onEdit: allowed.edit ? (r) => { setViewing(null); setForm({ mode: 'edit', row: r }); } : undefined,
    onDelete: allowed.delete ? confirm.del : undefined,
  };
  // A swap asked of you (you are the partner) is answered, never duplicated: only your own requests can be copied.
  const handlersFor = (r: Row): RequestRowHandlers<Row> => (r.employee.id === employeeId ? handlers : { ...handlers, onDuplicate: undefined });
  // Received Requests always show Accept / Decline; once answered (see Status) they stay, disabled.
  const showRespond = (r: Row) => r.can.respond || view === 'received';
  const actions = (r: Row) => (
    <>
      {showRespond(r) && (
        <>
          <RowActionButton tone="success" label="Available" disabled={!r.can.respond} className="disabled:opacity-40" onClick={() => respond(r, true)}><UserCheck /></RowActionButton>
          <RowActionButton tone="danger" label="Not available" disabled={!r.can.respond} className="disabled:opacity-40" onClick={() => respond(r, false)}><UserX /></RowActionButton>
        </>
      )}
      <RequestRowActions row={r} handlers={handlersFor(r)} undoTitle="Undo the approval: the previous shift is put back" />
    </>
  );
  const grouping = list.groupBy ? GROUP_BY[list.groupBy] : undefined;

  return (
    <section aria-label={tab.title} className="overflow-hidden rounded-md border border-border">
      <RequestToolbar title={tab.title} titleExtra={profileOf === undefined ? <MyShiftBadge /> : undefined} search={list.searchText} onSearch={list.setSearchText} filterCount={chips.length}
        onFilter={() => list.setFilterOpen(true)} onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
        bulk={{
          selectedCount: sel.picked.length,
          onExport: allowed.export ? () => shiftRequestService.exportCsv(params, sel.picked) : undefined,
          onApprove: allowed.approve ? () => confirm.bulkDecide('approve', sel.picked) : undefined,
          onReject: allowed.approve ? () => confirm.bulkDecide('reject', sel.picked) : undefined,
          onDelete: allowed.delete ? () => confirm.bulkDelete(sel.pickedRows, (r) => r.can.delete) : undefined,
        }} />
      <div className="p-2 sm:px-2.5">
        <RequestViewTabs label={tab.title} views={views} value={chosenView} labels={VIEW_LABEL} onChange={(v) => { setView(v); sel.clear(); }} />
        <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{(view && VIEW_NOTE[kind][view]) ?? tab.description}</p>
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          <SelectionBar total={sel.ids.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear} />
          <StatusLegend order={STATUS_ORDER} styles={STATUS_STYLE} active={list.filters.status} onToggle={list.toggleStatus} />
        </div>
        <AppliedFilters items={chips} onRemove={list.removeFilter} onClearAll={() => list.setFilters({})} />
        {query.error
          ? <EmptyState title={query.error.message}><Button variant="link" onClick={() => void query.refetch()}>Retry</Button></EmptyState>
          : (
            <DataTable<Row>
              rows={rows} loading={query.isLoading}
              empty={<EmptyState title={list.search || chips.length ? 'No shift requests match' : 'No records available at the moment'} />}
              primaryColumn={primaryColumn} columns={layout.columns}
              actionsHeader={<ColumnChooser {...layout.chooser} locked={primaryColumn} />} sort={list.sort} onSort={list.toggleSort}
              selection={{ selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (r) => r.employee.name }}
              rowAccent={(r) => STATUS_STYLE[r.status].edge}
              groupBy={grouping && ((r) => ({ key: grouping.of(r), label: grouping.of(r) }))} expandAll={!!list.search}
              rowActions={actions} actionsWidth={requestActionsWidth(handlers, view === 'received' || rows.some((row) => row.can.respond) ? 2 : 0)}
              onRowClick={setViewing} maxHeight="calc(100dvh - 360px)" />
          )}
      </div>

      <RequestDetailDialog<Row> row={shown} fields={detailFields} rows={rows} onNavigate={setViewing} onClose={() => setViewing(null)} onComments={setCommentsFor} {...(shown ? handlersFor(shown) : handlers)} />
      <ShiftRequestFormDialog target={form} kind={kind} lockedEmployee={profileOf} onClose={() => setForm(null)} />
      <ShiftRequestComments row={commentsFor} onClose={() => setCommentsFor(null)} />
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title={`Filter ${tab.title}`} sections={sections} values={list.filters}
        onApply={(v) => { list.setFilters(v); list.setFilterOpen(false); }} />
      <ConfirmDialog {...confirm.dialog} />
    </section>
  );
}
