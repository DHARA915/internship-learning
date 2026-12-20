import { useMemo, useState, type ReactNode } from 'react';
import { BriefcaseBusiness, Download, SquareCheck, SquareX, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import type { DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { SelectionBar } from '@/components/common/SelectionBar';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { formatDate } from '@/utils/date';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useMyWorkType, useWorkTypeRequestMutations, useWorkTypeRequests } from '@/hooks/queries/employee/useWorkTypeRequests';
import { workTypeRequestService } from '../services/workTypeRequest.service';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { currentValueText } from '../constants/currentValue';
import { WORK_TYPE_STATUS_ORDER, WORK_TYPE_STATUS_STYLE, workTypeStatusBadge } from '../constants/workTypeRequest.status';
import { statusQuickFilters } from '../constants/statusChips';
import { WORK_TYPE_GROUP_BY, workTypeRequestFilterSections } from '../constants/workTypeRequest.filters';
import type { WorkTypeRequest, WorkTypeRequestListParams, WorkTypeRequestSortKey, WorkTypeRequestView } from '../types/workTypeRequest.types';
import { useRequestList } from '../hooks/useRequestList';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useRequestConfirm } from '../hooks/useRequestConfirm';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { requestDetailParts } from '../constants/requestDetail';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { RequestViewTabs } from './RequestViewTabs';
import { RequestRowActions, type RequestRowHandlers } from './RequestRowActions';
import { WorkTypeRequestFormDialog, type WorkTypeRequestFormTarget } from './WorkTypeRequestFormDialog';
import { WorkTypeRequestComments } from './WorkTypeRequestComments';
import { PersonCell, StatusCell } from './requestCells';
import { commentColumn, historyText, requestActionsWidth, statusColumn, tillText } from './requestColumns';
import { personLabel } from './personLabel';
import { useListValue } from '@/hooks/store/useListValue';

const workTypeRequestPermissions = PERMISSIONS.workTypeRequest;
type Row = WorkTypeRequest;
const STATUS_CHIPS = statusQuickFilters(WORK_TYPE_STATUS_ORDER, WORK_TYPE_STATUS_STYLE);

/** Horilla work type request "Details" fields. */
const detailFields = (workTypeRequest: Row): [string, ReactNode][] => [
  ['Requested work type', workTypeRequest.work_type_name],
  ['Previous work type', workTypeRequest.previous_work_type_name ?? 'None'],
  ['Requested date', formatDate(workTypeRequest.requested_date)],
  ['Requested till', workTypeRequest.is_permanent ? 'Permanent' : formatDate(workTypeRequest.requested_till)],
  ['Status', <StatusCell status={workTypeStatusBadge(workTypeRequest)} />],
  ['Permanent request', workTypeRequest.is_permanent ? 'Yes' : 'No'],
  ['Description', workTypeRequest.description],
];

const VIEW_LABEL: Record<WorkTypeRequestView, string> = { mine: 'My Requests', team: 'Team Requests' };
const VIEW_NOTE: Record<WorkTypeRequestView, string> = {
  mine: 'Your own work type requests. Your reporting manager approves or rejects them.',
  team: 'Work type requests from your team, waiting for your decision.',
};
/** Columns hidden until chosen in the column chooser (Horilla's default columns leave them out). */
const HIDDEN_BY_DEFAULT = ['description', 'comment', 'history'];

/**
 * Employee → Requests → Work Type Requests (Horilla): Search, Filter, Actions, Create; "Select (N)"; the status legend;
 * status-coloured rows; the column chooser; Group By; Approve / Reject / Duplicate / Edit / Delete per row and in the
 * details window. Employees see their own requests; approvers get My Requests / Team Requests. What each row allows
 * comes from the server (`can`).
 */
export function WorkTypeRequestsTab({ tab, employeeId: profileOf }: { tab: RequestTabConfig; employeeId?: number }) {
  // `pinned`: shown inside one employee's profile: only that employee's requests, and new ones are for them.
  const { can, scopeOf, employeeId, reaches, isSelf } = usePermission();
  // On someone else's profile the list is that employee's. On your own profile it works exactly like the page: your requests and, for approvers, the team's.
  const own = profileOf !== undefined && isSelf(profileOf);
  const pinned = own ? undefined : profileOf;
  const listKey = `employee.requests.work-type${profileOf !== undefined ? `.profile.${profileOf}` : ''}`;
  // Approvers linked to an employee: My Requests (manage their own, never decide them) and Team Requests (decide the others').
  const views: WorkTypeRequestView[] = employeeId !== null && pinned === undefined && can(workTypeRequestPermissions.approve) ? ['mine', 'team'] : [];
  const split = views.length > 0;
  const [chosenView, setView] = useListValue<WorkTypeRequestView>(listKey, 'tab', 'mine');
  const view = split ? chosenView : undefined;
  const team = view === 'team';
  /** Team Requests: only actions whose scope reaches other employees. */
  const forView = (key: string) => (team ? !['own', null].includes(scopeOf(key)) : can(key));
  // Requests are made and edited only by the employee themselves; approvers decide the team's, they never raise or rewrite them.
  const mineOnly = (key: string) => employeeId !== null && !team && forView(key);
  const allowed = pinned !== undefined
    ? { create: reaches(workTypeRequestPermissions.create, pinned) && isSelf(pinned), edit: reaches(workTypeRequestPermissions.edit, pinned) && isSelf(pinned), delete: reaches(workTypeRequestPermissions.delete, pinned), approve: can(workTypeRequestPermissions.approve), export: can(workTypeRequestPermissions.export) }
    : { create: mineOnly(workTypeRequestPermissions.create), edit: mineOnly(workTypeRequestPermissions.edit), delete: forView(workTypeRequestPermissions.delete), approve: can(workTypeRequestPermissions.approve) && (!split || team), export: can(workTypeRequestPermissions.export) };
  const { data: lookups } = useScopedLookups(workTypeRequestPermissions.view);
  const mutations = useWorkTypeRequestMutations();

  const list = useRequestList<WorkTypeRequestSortKey>(listKey, 'created');
  const myWorkType = useMyWorkType(profileOf === undefined && employeeId !== null);
  const params: WorkTypeRequestListParams = { ...list.serverFilters, ...(pinned !== undefined && { employee_id: String(pinned) }), view, search: list.search || undefined, sort: list.sort.key, order: list.sort.order };
  const query = useWorkTypeRequests(params);
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const sections = useMemo(() => workTypeRequestFilterSections(lookups), [lookups]);
  const chips = describeFilters(sections, list.filters);
  const sel = useRowSelection(rows);

  // Dialogs.
  const [form, setForm] = useState<WorkTypeRequestFormTarget>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const shown = viewing ? (rows.find((row) => row.id === viewing.id) ?? viewing) : null;
  const [commentsFor, setCommentsFor] = useState<Row | null>(null);
  const confirm = useRequestConfirm<Row>({
    noun: 'work type request', putBack: 'work type',
    remove: mutations.remove.mutateAsync, approve: mutations.approve.mutateAsync, reject: mutations.reject.mutateAsync,
    bulk: (action, ids) => mutations.bulk.mutateAsync({ action, ids }),
    deleteUsage: workTypeRequestService.usage,
    onBulkDone: (ids) => { sel.clear(); if (viewing && ids.includes(viewing.id)) setViewing(null); },
  });

  // Columns (Horilla): Employee is fixed; the others can be hidden or reordered (saved per user).
  const primaryColumn: DataTableColumn<Row> = { key: 'employee', header: 'Employee', sortKey: 'employee', width: 200, cell: (workTypeRequest) => <PersonCell person={workTypeRequest.employee} />, text: (workTypeRequest) => personLabel(workTypeRequest.employee) };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    { key: 'work_type_name', header: 'Requested Work Type', width: 170 },
    { key: 'previous_work_type_name', header: 'Previous/Current Work Type', width: 200 },
    { key: 'requested_date', header: 'Requested Date', sortKey: 'requested_date', width: 140 },
    { key: 'requested_till', header: 'Requested Till', sortKey: 'requested_till', width: 130, text: tillText },
    statusColumn<Row>(workTypeStatusBadge),
    { key: 'description', header: 'Description', width: 200 },
    commentColumn<Row>(setCommentsFor),
    { key: 'history', header: 'History', width: 220, text: (workTypeRequest: Row) => historyText(workTypeRequest, WORK_TYPE_STATUS_STYLE[workTypeRequest.status].label) },
  ], []);
  const handlers: RequestRowHandlers<Row> = {
    onApprove: allowed.approve ? confirm.approve : undefined,
    onReject: allowed.approve ? confirm.reject : undefined,
    onDuplicate: allowed.create ? (workTypeRequest) => { setViewing(null); setForm({ mode: 'duplicate', row: workTypeRequest }); } : undefined,
    onEdit: allowed.edit ? (workTypeRequest) => { setViewing(null); setForm({ mode: 'edit', row: workTypeRequest }); } : undefined,
    onDelete: allowed.delete ? confirm.del : undefined,
  };
  const grouping = list.groupBy ? WORK_TYPE_GROUP_BY[list.groupBy] : undefined;

  const detail = shown ? requestDetailParts(shown, handlers, setCommentsFor) : null;
  return (
    <ListPage<Row>
      title={tab.title} embedded columnsKey={PREFERENCE_KEYS.workTypeRequestColumns} hiddenColumns={HIDDEN_BY_DEFAULT}
      searchText={list.searchText} onSearch={list.setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips} onRemoveFilter={list.removeFilter} onClearFilters={() => list.setFilters({})}
      toolbar={<BulkActionsMenu actions={[
        allowed.export && { label: sel.picked.length ? `Export (${sel.picked.length})` : 'Export', icon: <Download className="size-4" />, onSelect: () => workTypeRequestService.exportCsv(params, sel.picked) },
        allowed.approve && { label: 'Approve Requests', icon: <SquareCheck className="size-4" />, disabled: !sel.picked.length, onSelect: () => confirm.bulkDecide('approve', sel.picked) },
        allowed.approve && { label: 'Reject Requests', icon: <SquareX className="size-4" />, tone: 'danger', disabled: !sel.picked.length, onSelect: () => confirm.bulkDecide('reject', sel.picked) },
        allowed.delete && { label: 'Delete', icon: <Trash2 className="size-4" />, tone: 'danger', disabled: !sel.picked.length, onSelect: () => confirm.bulkDelete(sel.pickedRows, (workTypeRequest) => workTypeRequest.can.delete) },
      ]} />}
      createLabel="Create" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      summary={profileOf === undefined && myWorkType.data ? <div className="mb-3">profileOf === undefined && myWorkType.data ? <Badge tone="primary" className="py-1" title={myWorkType.data.till ? 'A temporary work type change is running' : 'Your current work type'}><BriefcaseBusiness className="size-3.5" /> {currentValueText('Your work type', myWorkType.data.work_type_name, myWorkType.data.till, myWorkType.data.back_to)}</Badge> : undefined</div> : undefined}
      tabs={(
        <>
          <RequestViewTabs label={tab.title} views={views} value={chosenView} labels={VIEW_LABEL} onChange={(workTypeRequestView) => { setView(workTypeRequestView); sel.clear(); }} />
          <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{view ? VIEW_NOTE[view] : tab.description}</p>
        </>
      )}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ status: list.filters.status }} onToggle={(_key, value) => list.toggleStatus(value)} />}
      selectionBar={<SelectionBar total={sel.ids.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear} />}
      rows={rows} loading={query.isLoading} error={query.error} onRetry={() => void query.refetch()}
      primaryColumn={primaryColumn} columns={allColumns} sort={list.sort} onSort={list.toggleSort}
      selection={{ selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (workTypeRequest) => workTypeRequest.employee.name }}
      rowAccent={(workTypeRequest) => WORK_TYPE_STATUS_STYLE[workTypeRequest.status].edge}
      groupBy={grouping && ((workTypeRequest) => ({ key: grouping.of(workTypeRequest), label: grouping.of(workTypeRequest) }))} expandAll={!!list.search}
      rowActions={(workTypeRequest) => <RequestRowActions row={workTypeRequest} handlers={handlers} undoTitle="Undo the approval: the previous work type is put back" />}
      actionsWidth={requestActionsWidth(handlers)} onRowClick={setViewing} maxHeight="calc(100dvh - 360px)"
      emptyTitle={list.search || chips.length ? 'No work type requests match' : 'No records available at the moment'}
    >
      {shown && detail && (
        <RecordDetailDialog title="Details" layout="compact" actionsLayout="grid" onClose={() => setViewing(null)} nav={detailNav(rows, shown, (id) => setViewing(rows.find((row) => row.id === id) ?? null))}
          heading={detail.heading} facts={detailFields(shown).map(([label, value]) => ({ label, value, wide: label === 'Description' }))} actions={detail.actions}>{detail.comments}</RecordDetailDialog>
      )}
      <WorkTypeRequestFormDialog target={form} lockedEmployee={profileOf} onClose={() => setForm(null)} />
      <WorkTypeRequestComments row={commentsFor} onClose={() => setCommentsFor(null)} />
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title={`Filter ${tab.title}`} sections={sections} values={list.filters}
        onApply={(filterValues) => { list.setFilters(filterValues); list.setFilterOpen(false); }} />
      {confirm.isDeleteUsage ? <DeleteConfirmationDialog {...confirm.deleteUsageDialog} /> : <ActionDialog {...confirm.dialog} />}
    </ListPage>
  );
}
