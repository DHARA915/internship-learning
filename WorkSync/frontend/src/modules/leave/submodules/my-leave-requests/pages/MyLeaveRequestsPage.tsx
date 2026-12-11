import { useState } from 'react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { Ban, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { useLeaveRequestMutations, useMyLeaveRequests } from '@/hooks/queries/leave/useLeaveRequests';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { LeaveConfigPage } from '../../../shared/LeaveConfigPage';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { formatDate } from '@/utils/date';
import { formatDays } from '../../../shared/leave.format';
import { LEAVE_STATUS, LEAVE_STATUS_CHIPS } from '../constants/leaveStatus';
import { useListFilters } from '../../../shared/useListFilters';
import type { LeaveRequest } from '../types/leaveRequest.types';
import { LeaveBalanceCards } from '../components/LeaveBalanceCards';
import { RequestExtra } from '../components/RequestExtra';
import { ApplyLeaveDialog, type ApplyLeaveTarget } from '../components/ApplyLeaveDialog';
import { MY_REQUEST_COLUMNS, MY_REQUEST_PRIMARY_COLUMN, myRequestFilterSections } from '../constants/myRequest.columns';

const STATUS_FILTER = { key: 'status', label: 'Status', type: 'select' as const, options: Object.entries(LEAVE_STATUS).map(([value, status]) => ({ value, label: status.label })) };

/**
 * Leave → My Leave Requests: the signed-in employee's own leave. The balances sit above the list; Apply opens the form (with a live check of the days and
 * the balance), and a row can be changed while it waits (or after a rejection), cancelled, or deleted. Approving and rejecting is Leave Requests (later).
 */
export default function MyLeaveRequestsPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.leave.all);
  const { can, employeeId } = usePermission();
  const list = useListFilters();
  const [form, setForm] = useState<ApplyLeaveTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState<LeaveRequest | null>(null);
  const [deleting, setDeleting] = useState<LeaveRequest | null>(null);
  const mutations = useLeaveRequestMutations();
  const { filters } = list;

  const requests = useMyLeaveRequests({ status: filters.status || undefined, leave_type_id: filters.leave_type_id || undefined, date_from: filters.date_from || undefined, date_to: filters.date_to || undefined, page: list.page, per_page: list.perPage }, can(P.myLeaveRequest.view));
  const leaveTypes = useLeaveTypes({}, can(P.leaveType.view));
  const sections = [{ ...myRequestFilterSections(leaveTypes.data)[0]!, fields: [STATUS_FILTER, ...myRequestFilterSections(leaveTypes.data)[0]!.fields] }];
  const chips = describeFilters(sections, filters);
  const rows = requests.data?.data ?? [];
  const mayEdit = rows.some((row) => row.can.edit);
  const mayCancel = rows.some((row) => row.can.cancel);
  const mayDelete = rows.some((row) => row.can.delete);

  const fail = (error: Error) => toast.error(error.message);
  const cancel = () => {
    if (!cancelling) return;
    const wasApproved = cancelling.status === 'approved';
    mutations.cancel.mutate(cancelling.id, {
      onSuccess: () => { toast.success(wasApproved ? `Leave cancelled. ${formatDays(cancelling.days)} are back in your balance.` : 'Leave request cancelled.'); setCancelling(null); },
      onError: (error) => { fail(error); setCancelling(null); },
    });
  };
  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, { onSuccess: () => { toast.success('Leave request deleted.'); setDeleting(null); }, onError: (error) => { fail(error); setDeleting(null); } });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <LeaveConfigPage<LeaveRequest>
      title="My Leave Requests" embedded={profileOf !== undefined} onOpenFilter={() => list.setFilterOpen(true)} filters={chips} summary={<LeaveBalanceCards />}
      onRemoveFilter={(key) => (key === 'date_from' ? list.removeRange('date_from', 'date_to') : list.removeFilter(key))} onClearFilters={() => list.setFilters({})}
      createLabel="Apply" onCreate={can(P.myLeaveRequest.create) && employeeId !== null ? () => setForm({ mode: 'apply' }) : undefined}
      rows={rows} loading={requests.isPending} error={requests.isError ? (requests.error as Error) : null} onRetry={() => void requests.refetch()}
      primaryColumn={MY_REQUEST_PRIMARY_COLUMN} columns={MY_REQUEST_COLUMNS} emptyTitle="You have no leave requests" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={LEAVE_STATUS_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(mayEdit) + Number(mayCancel) + Number(mayDelete)) * 32}
      rowActions={mayEdit || mayCancel || mayDelete ? (row) => (
        <>
          {mayEdit && (row.can.edit ? <RowActionButton label={`Edit ${row.leave_type.name} request`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton> : <RowActionSpacer />)}
          {mayCancel && (row.can.cancel ? <RowActionButton label={`Cancel ${row.leave_type.name} request`} onClick={() => setCancelling(row)}><Ban /></RowActionButton> : <RowActionSpacer />)}
          {mayDelete && (row.can.delete ? <RowActionButton tone="danger" label={`Delete ${row.leave_type.name} request`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
        </>
      ) : undefined}
      pagination={(requests.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={requests.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Leave Requests" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={`${viewed.leave_type.name} · ${formatDate(viewed.start_date)}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([MY_REQUEST_PRIMARY_COLUMN, ...MY_REQUEST_COLUMNS], viewed)}
          actions={[
            viewed.can.edit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            viewed.can.cancel && { label: 'Cancel Request', variant: 'outline', onClick: () => { setViewing(null); setCancelling(viewed); } },
            viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
          <RequestExtra row={viewed} />
        </RecordDetailDialog>
      )}
      <ApplyLeaveDialog target={form} onClose={() => setForm(null)} />
      <ConfirmDialog open={!!cancelling} confirmLabel="Yes, Cancel" busy={mutations.cancel.isPending} onConfirm={cancel} onOpenChange={(open) => !open && setCancelling(null)}
        message={cancelling ? (cancelling.status === 'approved' ? `Are you sure you want to cancel your approved ${cancelling.leave_type.name} leave? Its ${formatDays(cancelling.days)} go back to your balance.` : `Are you sure you want to cancel this ${cancelling.leave_type.name} request?`) : ''} />
      <ConfirmDialog open={!!deleting} message={deleting ? `Are you sure you want to delete this ${deleting.leave_type.name} request? This cannot be undone.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </LeaveConfigPage>
  );
}
