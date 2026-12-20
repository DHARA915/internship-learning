import { useState } from 'react';
import { Ban, Check, SquareCheck, SquareX, X } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { useLeaveApprovalMutations, useLeaveApprovals } from '@/hooks/queries/leave/useLeaveApprovals';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { rejectPrompt } from '@/components/common/actionText';
import { SelectionBar } from '@/components/common/SelectionBar';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { useListFilters } from '@/hooks/common/useListFilters';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { useListValue } from '@/hooks/store/useListValue';
import { formatDays, LEAVE_LIVE } from '../../../shared/leave.format';
import { LEAVE_STATUS, LEAVE_STATUS_CHIPS } from '../../my-leave-requests/constants/leaveStatus';
import { STATE_LOOK } from '@/components/common/stateColors';
import { APPROVAL_COLUMNS, APPROVAL_PRIMARY_COLUMN, approvalFilterSections } from '../constants/approval.columns';
import { ApprovalExtra } from '../components/ApprovalExtra';
import type { BulkDecisionResult, LeaveApproval } from '../types/leaveApproval.types';
import { plural } from '@/utils/plural';


/** What the confirmation asks before anything is sent. */
type Confirm = { kind: 'approve' | 'cancel'; rows: LeaveApproval[] } | null;

/**
 * Leave → Leave Requests: the leave of the people the signed-in approver may decide for (their team for a reporting manager, everyone for HR).
 * It opens on the requests that are waiting. Approving takes the days off the employee's balance, rejecting asks for a reason and also stops approved leave
 * that has not started (the days go back); HR cancels leave that has already started. Several waiting requests can be approved or rejected at once.
 */
export default function LeaveRequestsPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const { can } = usePermission();
  // Inside an employee's profile the list is that employee's requests (all statuses); on its own it opens on the waiting ones.
  const embedded = profileOf !== undefined;
  const listKey = embedded ? `leave.leave-requests.profile.${profileOf}` : 'leave.leave-requests';
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const list = useListFilters(listKey, searchText, embedded ? {} : { status: 'requested' });
  const [viewing, setViewing] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [rejecting, setRejecting] = useState<number[] | null>(null);
  const mutations = useLeaveApprovalMutations();
  const { filters } = list;

  const requests = useLeaveApprovals({
    status: filters.status || undefined, leave_type_id: filters.leave_type_id || undefined, name_or_badge: searchText || undefined, employee_id: profileOf ?? (filters.employee_id ? Number(filters.employee_id) : undefined),
    date_from: filters.date_from || undefined, date_to: filters.date_to || undefined, page: list.page, per_page: list.perPage,
  }, can(P.leaveRequest.view));
  const leaveTypes = useLeaveTypes({}, can(P.leaveType.view));
  const { data: lookups } = useScopedLookups(embedded ? undefined : P.leaveRequest.view);
  const sections = approvalFilterSections(leaveTypes.data, lookups?.employees);
  const chips = describeFilters(sections, filters);
  const rows = requests.data?.data ?? [];
  const selection = useRowSelection(rows, (row) => row.can.approve);
  const slots = { approve: rows.some((row) => row.can.approve), reject: rows.some((row) => row.can.reject), cancel: rows.some((row) => row.can.cancel) };

  const fail = (error: Error) => toast.error(error.message);
  const report = (decision: string) => (result: BulkDecisionResult) => {
    if (result.done) toast.success(`${plural(result.done, 'request')} ${decision}.`);
    if (result.skipped.length) toast.warning(`${plural(result.skipped.length, 'request')} skipped: ${result.skipped[0]!.reason}`);
    selection.clear();
  };
  const approve = (target: LeaveApproval[]) => {
    const [only] = target;
    if (target.length === 1 && only) {
      mutations.approve.mutate(only.id, { onSuccess: () => toast.success(`Leave approved. ${formatDays(only.days)} taken from ${only.employee.name}'s ${only.leave_type.name}.`), onError: fail, onSettled: () => setConfirm(null) });
    } else mutations.bulk.mutate({ decision: 'approve', ids: target.map((row) => row.id) }, { onSuccess: report('approved'), onError: fail, onSettled: () => setConfirm(null) });
  };
  const reject = (reason: string) => {
    const ids = rejecting ?? [];
    const wasApproved = ids.length === 1 ? rows.find((row) => row.id === ids[0]) : undefined;
    if (ids.length === 1) mutations.reject.mutate({ id: ids[0]!, reason }, { onSuccess: () => toast.success(wasApproved?.status === 'approved' ? `Leave rejected. ${formatDays(wasApproved.days)} are back in ${wasApproved.employee.name}'s ${wasApproved.leave_type.name} balance.` : 'Leave rejected.'), onError: fail, onSettled: () => setRejecting(null) });
    else mutations.bulk.mutate({ decision: 'reject', ids, reason }, { onSuccess: report('rejected'), onError: fail, onSettled: () => setRejecting(null) });
  };
  const cancel = (target: LeaveApproval) => mutations.cancel.mutate(target.id, {
    onSuccess: () => toast.success(`Leave cancelled. ${formatDays(target.days)} are back in ${target.employee.name}'s balance.`), onError: fail, onSettled: () => setConfirm(null),
  });
  const askApprove = (target: LeaveApproval[]) => setConfirm({ kind: 'approve', rows: target });
  const confirmText = (): string => {
    if (!confirm) return '';
    const [first] = confirm.rows;
    if (confirm.kind === 'cancel') return `Are you sure you want to cancel ${first?.employee.name}'s approved ${first?.leave_type.name} leave? Its ${formatDays(first?.days ?? 0)} go back to their balance.`;
    return confirm.rows.length === 1 ? `Are you sure you want to approve ${first?.employee.name}'s ${first?.leave_type.name} request? ${formatDays(first?.days ?? 0)} will be taken from their balance.` : `Are you sure you want to approve these ${confirm.rows.length} requests? Their days are taken from each balance.`;
  };
  const busy = mutations.approve.isPending || mutations.bulk.isPending || mutations.cancel.isPending;

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<LeaveApproval>
      live={LEAVE_LIVE}
      title="Leave Requests" embedded={embedded} searchText={searchText} onSearch={embedded ? undefined : (text) => { setSearchText(text); selection.clear(); }} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => (key === 'date_from' ? list.removeRange('date_from', 'date_to') : list.removeFilter(key))} onClearFilters={() => list.setFilters({})}
      rows={rows} loading={requests.isPending} error={requests.isError ? (requests.error as Error) : null} onRetry={() => void requests.refetch()}
      primaryColumn={APPROVAL_PRIMARY_COLUMN} columns={APPROVAL_COLUMNS} rowAccent={(row) => STATE_LOOK[LEAVE_STATUS[row.status].state].edge} emptyTitle={filters.status === 'requested' ? 'No leave requests are waiting for a decision' : 'No leave requests found'} onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={LEAVE_STATUS_CHIPS} values={filters} onToggle={(key, value) => { list.toggleFilter(key, value); selection.clear(); }} />}
      toolbar={slots.approve && (
        <BulkActionsMenu actions={[
          { label: 'Approve Selected', icon: <SquareCheck className="size-4" />, disabled: !selection.picked.length || mutations.bulk.isPending, onSelect: () => askApprove(selection.pickedRows) },
          { label: 'Reject Selected', icon: <SquareX className="size-4" />, tone: 'danger', disabled: !selection.picked.length || mutations.bulk.isPending, onSelect: () => setRejecting(selection.picked) },
        ]} />
      )}
      selectionBar={slots.approve && <SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear} />}
      selection={slots.approve ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee.name } : undefined}
      actionsWidth={20 + Object.values(slots).filter(Boolean).length * 32}
      rowActions={Object.values(slots).some(Boolean) ? (row) => (
        <>
          {slots.approve && (row.can.approve ? <RowActionButton tone="success" label={`Approve ${row.employee.name}'s request`} onClick={() => askApprove([row])}><Check /></RowActionButton> : <RowActionSpacer />)}
          {slots.reject && (row.can.reject ? <RowActionButton tone="danger" label={`Reject ${row.employee.name}'s request`} onClick={() => setRejecting([row.id])}><X /></RowActionButton> : <RowActionSpacer />)}
          {slots.cancel && (row.can.cancel ? <RowActionButton tone="danger" label={`Cancel ${row.employee.name}'s approved leave`} onClick={() => setConfirm({ kind: 'cancel', rows: [row] })}><Ban /></RowActionButton> : <RowActionSpacer />)}
        </>
      ) : undefined}
      pagination={(requests.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={requests.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Leave Requests" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); selection.clear(); }} />
      {viewed && (
        <RecordDetailDialog title={`${viewed.employee.name} · ${viewed.leave_type.name}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([APPROVAL_PRIMARY_COLUMN, ...APPROVAL_COLUMNS], viewed)}
          actions={[
            viewed.can.approve && { label: 'Approve', onClick: () => askApprove([viewed]) },
            viewed.can.reject && { label: 'Reject', variant: 'destructive', onClick: () => setRejecting([viewed.id]) },
            viewed.can.cancel && { label: 'Cancel Leave', variant: 'outline', onClick: () => setConfirm({ kind: 'cancel', rows: [viewed] }) },
          ]}>
          <ApprovalExtra row={viewed} />
        </RecordDetailDialog>
      )}
      <ActionDialog open={!!rejecting} {...rejectPrompt(rejecting?.length ?? 0)} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={mutations.reject.isPending || mutations.bulk.isPending}
        onConfirm={reject} onOpenChange={(open) => !open && setRejecting(null)} />
      <ActionDialog open={!!confirm} message={confirmText()} confirmLabel={confirm?.kind === 'cancel' ? 'Yes, Cancel Leave' : 'Yes, Approve'} busy={busy}
        onConfirm={() => confirm && (confirm.kind === 'cancel' ? cancel(confirm.rows[0]!) : approve(confirm.rows))} onOpenChange={(open) => !open && setConfirm(null)} />
    </ListPage>
  );
}
