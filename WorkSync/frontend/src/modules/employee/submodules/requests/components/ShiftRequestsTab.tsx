import { useMemo, useState, type ReactNode } from 'react';
import { Clock, Download, SquareCheck, SquareX, Trash2, UserCheck, UserX } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { SelectionBar } from '@/components/common/SelectionBar';
import { FilterDrawer, describeFilters, type FilterSection } from '@/components/common/FilterDrawer';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { formatDate } from '@/utils/date';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useMyShift, useShiftRequestMutations, useShiftRequests } from '@/hooks/queries/employee/useShiftRequests';
import { shiftRequestService } from '../services/shiftRequest.service';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { currentValueText } from '../constants/currentValue';
import { PARTNER_RESPONSE, STATUS_ORDER, STATUS_STYLE, statusBadge } from '../constants/shiftRequest.status';
import { statusQuickFilters } from '../constants/statusChips';
import { GROUP_BY, shiftRequestFilterSections } from '../constants/shiftRequest.filters';
import type { ShiftRequest, ShiftRequestListParams, ShiftRequestSortKey, ShiftRequestTabKind, ShiftRequestView } from '../types/shiftRequest.types';
import { useRequestList } from '../hooks/useRequestList';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useRequestConfirm } from '../hooks/useRequestConfirm';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { requestDetailParts } from '../constants/requestDetail';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { RequestViewTabs } from './RequestViewTabs';
import { RequestRowActions, type RequestRowHandlers } from './RequestRowActions';
import { ShiftRequestFormDialog, type ShiftRequestFormTarget } from './ShiftRequestFormDialog';
import { ShiftRequestComments } from './ShiftRequestComments';
import { personLabel } from './personLabel';
import { PersonCell, StatusCell } from './requestCells';
import { commentColumn, historyText, requestActionsWidth, statusColumn as sharedStatusColumn, tillText } from './requestColumns';
import { useListValue } from '@/hooks/store/useListValue';

const shiftRequestPermissions = PERMISSIONS.shiftRequest;
type Row = ShiftRequest;
const STATUS_CHIPS = statusQuickFilters(STATUS_ORDER, STATUS_STYLE);

const VIEW_LABEL: Record<ShiftRequestView, string> = { mine: 'My Requests', received: 'Received Requests', team: 'Team Requests' };
const VIEW_NOTE: Record<ShiftRequestTabKind, Partial<Record<ShiftRequestView, string>>> = {
  requests: { team: 'Shift requests from your team, waiting for your decision.' },
  allocations: {
    mine: 'Swap requests you sent to colleagues.',
    received: 'Colleagues asking to swap shifts with you. Accept or decline each request.',
    team: 'Swap requests from your team that the colleague accepted, waiting for your decision.',
  },
};

const personCell = (shiftRequestPerson: Row['employee'] | null) => <PersonCell person={shiftRequestPerson} />;
/** Inside one employee's profile the list is already theirs: drop the Employee / name filters. */
const PINNED_HIDDEN = ['employee_id', 'name_or_badge'];
const forProfile = (sections: FilterSection[]) => sections.map((section) => ({ ...section, fields: section.fields.filter((field) => !PINNED_HIDDEN.includes(field.key)) })).filter((value) => value.fields.length);

/** The colleague's answer to a swap (dot + label). */
const partnerAnswer = (shiftRequest: Row) => shiftRequest.partner_response && (
  <span className={cn('flex items-center gap-1.5', PARTNER_RESPONSE[shiftRequest.partner_response].text)}>
    <span className={cn('size-2 rounded-full', PARTNER_RESPONSE[shiftRequest.partner_response].dot)} />{PARTNER_RESPONSE[shiftRequest.partner_response].label}
  </span>
);

/** Status as a badge (swaps: Pending → Accepted → Approved / Rejected, or Declined). */
const statusColumn = sharedStatusColumn<Row>(statusBadge);

/** Horilla shift request "Details" fields: the colleague and their answer (swaps), shifts, dates, status and description. */
const detailFields = (shiftRequest: Row): [string, ReactNode][] => [
  ...(shiftRequest.reallocate ? [['Reallocate to', personLabel(shiftRequest.reallocate)], ['User availability', partnerAnswer(shiftRequest)]] as [string, ReactNode][] : []),
  ['Requested shift', shiftRequest.shift_name],
  ['Previous shift', shiftRequest.previous_shift_name ?? 'None'],
  ['Requested date', formatDate(shiftRequest.requested_date)],
  ['Requested till', shiftRequest.is_permanent ? 'Permanent' : formatDate(shiftRequest.requested_till)],
  ['Status', <StatusCell status={statusBadge(shiftRequest)} />],
  ['Permanent shift', shiftRequest.is_permanent ? 'Yes' : 'No'],
  ['Description', shiftRequest.description],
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
  const listKey = `employee.requests.shift.${kind}${profileOf !== undefined ? `.profile.${profileOf}` : ''}`;
  // Sub tabs for employees: My Requests (manage their own, never approve / reject them), Received Requests (swaps
  // asking them: accept or decline) and, for approvers, Team Requests (decide the others'). Admin (no employee) sees one list.
  const views: ShiftRequestView[] = employeeId === null || pinned !== undefined ? [] : [
    ...(kind === 'allocations' || can(shiftRequestPermissions.approve) ? ['mine' as const] : []),
    ...(kind === 'allocations' ? ['received' as const] : []),
    ...(can(shiftRequestPermissions.approve) ? ['team' as const] : []),
  ];
  const split = views.length > 0;
  const [chosenView, setView] = useListValue<ShiftRequestView>(listKey, 'tab', 'mine');
  const view = split ? chosenView : undefined;
  const team = view === 'team';
  /** Team Requests: only actions whose scope reaches other employees; Received Requests: only accept / decline. */
  const forView = (key: string) => (view === 'received' ? false : team ? !['own', null].includes(scopeOf(key)) : can(key));
  // Requests are made and edited only by the employee themselves; approvers decide the team's, they never raise or rewrite them.
  const mineOnly = (key: string) => employeeId !== null && !team && forView(key);
  const allowed = pinned !== undefined
    ? { create: reaches(shiftRequestPermissions.create, pinned) && isSelf(pinned) && view !== 'received', edit: reaches(shiftRequestPermissions.edit, pinned) && isSelf(pinned) && view !== 'received', delete: reaches(shiftRequestPermissions.delete, pinned) && view !== 'received', approve: can(shiftRequestPermissions.approve) && view !== 'received', export: can(shiftRequestPermissions.export) }
    : { create: mineOnly(shiftRequestPermissions.create), edit: mineOnly(shiftRequestPermissions.edit), delete: forView(shiftRequestPermissions.delete), approve: can(shiftRequestPermissions.approve) && (!split || team), export: can(shiftRequestPermissions.export) };
  const { data: lookups } = useScopedLookups(shiftRequestPermissions.view);
  const mutations = useShiftRequestMutations();

  const list = useRequestList<ShiftRequestSortKey>(listKey, 'created');
  const myShift = useMyShift(profileOf === undefined && employeeId !== null);
  const params: ShiftRequestListParams = { ...list.serverFilters, ...(pinned !== undefined && !split && { employee_id: String(pinned) }), tab: kind, view, search: list.search || undefined, sort: list.sort.key, order: list.sort.order };
  const query = useShiftRequests(params);
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const sections = useMemo(() => (pinned === undefined ? (items: FilterSection[]) => items : forProfile)(shiftRequestFilterSections(lookups)), [lookups, pinned]);
  const chips = describeFilters(sections, list.filters);
  const sel = useRowSelection(rows);

  // Dialogs.
  const [form, setForm] = useState<ShiftRequestFormTarget>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const shown = viewing ? (rows.find((row) => row.id === viewing.id) ?? viewing) : null;
  const [commentsFor, setCommentsFor] = useState<Row | null>(null);
  const confirm = useRequestConfirm<Row>({
    noun: 'shift request', putBack: 'shift',
    remove: mutations.remove.mutateAsync, approve: mutations.approve.mutateAsync, reject: mutations.reject.mutateAsync,
    bulk: (action, ids) => mutations.bulk.mutateAsync({ action, ids }),
    deleteUsage: shiftRequestService.usage,
    // Swaps: the colleague accepts or declines.
    extra: {
      available: { label: 'Accept', run: (shiftRequest) => mutations.respond.mutateAsync({ id: shiftRequest.id, available: true }).then(() => 'You accepted the swap. It now waits for approval.') },
      decline: { label: 'Decline', run: (shiftRequest) => mutations.respond.mutateAsync({ id: shiftRequest.id, available: false }).then(() => 'You declined the swap.') },
    },
    onBulkDone: (ids) => { sel.clear(); if (viewing && ids.includes(viewing.id)) setViewing(null); },
  });
  const respond = (shiftRequest: Row, available: boolean) => confirm.open({
    kind: available ? 'available' : 'decline', ids: [shiftRequest.id], row: shiftRequest,
    message: available
      ? `Accept the shift swap with ${shiftRequest.employee.name}? You will work the ${shiftRequest.previous_shift_name ?? 'previous'} shift from ${shiftRequest.requested_date}${shiftRequest.is_permanent ? '' : ` till ${shiftRequest.requested_till}`}, once approved.`
      : `Decline the shift swap with ${shiftRequest.employee.name}? The request will be canceled.`,
  });

  // Columns: Employee is fixed; the others can be hidden or reordered (saved per user).
  const primaryColumn: DataTableColumn<Row> = { key: 'employee', header: 'Employee', sortKey: 'employee', width: 200, cell: (shiftRequest) => personCell(shiftRequest.employee), text: (shiftRequest) => personLabel(shiftRequest.employee) };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    ...(kind === 'allocations' ? [
      { key: 'allocated', header: 'Allocated Employee', width: 190, cell: (shiftRequest: Row) => personCell(shiftRequest.reallocate), text: (shiftRequest: Row) => shiftRequest.reallocate && personLabel(shiftRequest.reallocate) },
      // Swaps: the status sits next to the colleague, so it never hides under the sticky Actions column.
      statusColumn,
      { key: 'user_availability', header: 'User Availability', width: 160, text: (shiftRequest: Row) => shiftRequest.partner_response && PARTNER_RESPONSE[shiftRequest.partner_response].label, cell: partnerAnswer },
    ] : []),
    { key: 'shift_name', header: 'Requested Shift', width: 150 },
    { key: 'previous_shift_name', header: 'Previous/Current Shift', width: 170 },
    { key: 'requested_date', header: 'Requested Date', sortKey: 'requested_date', width: 140 },
    { key: 'requested_till', header: 'Requested Till', sortKey: 'requested_till', width: 130, text: tillText },
    ...(kind === 'allocations' ? [] : [statusColumn]),
    { key: 'description', header: 'Description', width: 200 },
    commentColumn<Row>(setCommentsFor),
    { key: 'history', header: 'History', width: 220, text: (shiftRequest: Row) => historyText(shiftRequest, STATUS_STYLE[shiftRequest.status].label) },
  ], [kind]);

  const handlers: RequestRowHandlers<Row> = {
    onApprove: allowed.approve ? confirm.approve : undefined,
    onReject: allowed.approve ? confirm.reject : undefined,
    onDuplicate: allowed.create ? (shiftRequest) => { setViewing(null); setForm({ mode: 'duplicate', row: shiftRequest }); } : undefined,
    onEdit: allowed.edit ? (shiftRequest) => { setViewing(null); setForm({ mode: 'edit', row: shiftRequest }); } : undefined,
    onDelete: allowed.delete ? confirm.del : undefined,
  };
  // A swap asked of you (you are the partner) is answered, never duplicated: only your own requests can be copied.
  const handlersFor = (shiftRequest: Row): RequestRowHandlers<Row> => (shiftRequest.employee.id === employeeId ? handlers : { ...handlers, onDuplicate: undefined });
  // Received Requests always show Accept / Decline; once answered (see Status) they stay, disabled.
  const showRespond = (shiftRequest: Row) => shiftRequest.can.respond || view === 'received';
  const actions = (shiftRequest: Row) => (
    <>
      {showRespond(shiftRequest) && (
        <>
          <RowActionButton tone="success" label="Available" disabled={!shiftRequest.can.respond} className="disabled:opacity-40" onClick={() => respond(shiftRequest, true)}><UserCheck /></RowActionButton>
          <RowActionButton tone="danger" label="Not available" disabled={!shiftRequest.can.respond} className="disabled:opacity-40" onClick={() => respond(shiftRequest, false)}><UserX /></RowActionButton>
        </>
      )}
      <RequestRowActions row={shiftRequest} handlers={handlersFor(shiftRequest)} undoTitle="Undo the approval: the previous shift is put back" />
    </>
  );
  const grouping = list.groupBy ? GROUP_BY[list.groupBy] : undefined;

  const detail = shown ? requestDetailParts(shown, handlersFor(shown), setCommentsFor) : null;
  return (
    <ListPage<Row>
      title={tab.title} embedded columnsKey={kind === 'allocations' ? PREFERENCE_KEYS.shiftAllocationColumns : PREFERENCE_KEYS.shiftRequestColumns} hiddenColumns={HIDDEN_BY_DEFAULT[kind]}
      searchText={list.searchText} onSearch={list.setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips} onRemoveFilter={list.removeFilter} onClearFilters={() => list.setFilters({})}
      toolbar={<BulkActionsMenu actions={[
        allowed.export && { label: sel.picked.length ? `Export (${sel.picked.length})` : 'Export', icon: <Download className="size-4" />, onSelect: () => shiftRequestService.exportCsv(params, sel.picked) },
        allowed.approve && { label: 'Approve Requests', icon: <SquareCheck className="size-4" />, disabled: !sel.picked.length, onSelect: () => confirm.bulkDecide('approve', sel.picked) },
        allowed.approve && { label: 'Reject Requests', icon: <SquareX className="size-4" />, tone: 'danger', disabled: !sel.picked.length, onSelect: () => confirm.bulkDecide('reject', sel.picked) },
        allowed.delete && { label: 'Delete', icon: <Trash2 className="size-4" />, tone: 'danger', disabled: !sel.picked.length, onSelect: () => confirm.bulkDelete(sel.pickedRows, (shiftRequest) => shiftRequest.can.delete) },
      ]} />}
      createLabel="Create" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      summary={profileOf === undefined && myShift.data ? <div className="mb-3">profileOf === undefined && myShift.data ? <Badge tone="primary" className="py-1" title={myShift.data.till ? 'A temporary shift change is running' : 'Your current shift'}><Clock className="size-3.5" /> {currentValueText('Your shift', myShift.data.shift_name, myShift.data.till, myShift.data.back_to)}</Badge> : undefined</div> : undefined}
      tabs={(
        <>
          <RequestViewTabs label={tab.title} views={views} value={chosenView} labels={VIEW_LABEL} onChange={(shiftRequestView) => { setView(shiftRequestView); sel.clear(); }} />
          <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{(view && VIEW_NOTE[kind][view]) ?? tab.description}</p>
        </>
      )}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ status: list.filters.status }} onToggle={(_key, value) => list.toggleStatus(value)} />}
      selectionBar={<SelectionBar total={sel.ids.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear} />}
      rows={rows} loading={query.isLoading} error={query.error} onRetry={() => void query.refetch()}
      primaryColumn={primaryColumn} columns={allColumns} sort={list.sort} onSort={list.toggleSort}
      selection={{ selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (shiftRequest) => shiftRequest.employee.name }}
      rowAccent={(shiftRequest) => STATUS_STYLE[shiftRequest.status].edge}
      groupBy={grouping && ((shiftRequest) => ({ key: grouping.of(shiftRequest), label: grouping.of(shiftRequest) }))} expandAll={!!list.search}
      rowActions={actions} actionsWidth={requestActionsWidth(handlers, view === 'received' || rows.some((row) => row.can.respond) ? 2 : 0)}
      onRowClick={setViewing} maxHeight="calc(100dvh - 360px)"
      emptyTitle={list.search || chips.length ? 'No shift requests match' : 'No records available at the moment'}
    >
      {shown && detail && (
        <RecordDetailDialog title="Details" layout="compact" actionsLayout="grid" onClose={() => setViewing(null)} nav={detailNav(rows, shown, (id) => setViewing(rows.find((row) => row.id === id) ?? null))}
          heading={detail.heading} facts={detailFields(shown).map(([label, value]) => ({ label, value, wide: label === 'Description' }))} actions={detail.actions}>{detail.comments}</RecordDetailDialog>
      )}
      <ShiftRequestFormDialog target={form} kind={kind} lockedEmployee={profileOf} onClose={() => setForm(null)} />
      <ShiftRequestComments row={commentsFor} onClose={() => setCommentsFor(null)} />
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title={`Filter ${tab.title}`} sections={sections} values={list.filters}
        onApply={(filterValues) => { list.setFilters(filterValues); list.setFilterOpen(false); }} />
      {confirm.isDeleteUsage ? <DeleteConfirmationDialog {...confirm.deleteUsageDialog} /> : <ActionDialog {...confirm.dialog} />}
    </ListPage>
  );
}
