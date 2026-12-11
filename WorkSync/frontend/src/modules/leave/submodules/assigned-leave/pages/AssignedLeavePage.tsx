import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useAssignedLeaveMutations, useAssignedLeaves } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { QuickFilters } from '@/components/common/QuickFilters';
import { ListPage } from '@/components/common/ListPage';
import { LEAVE_LIVE } from '../../../shared/leave.format';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { BalanceLedger } from '../../leave-balance/components/BalanceLedger';
import { BALANCE_COLUMNS, BALANCE_EMPLOYEE_COLUMN, BALANCE_TYPE_COLUMN, balanceFilterSections, leaveTypeQuickFilters } from '../../leave-balance/constants/balance.columns';
import { useBalanceListState } from '../../leave-balance/hooks/useBalanceListState';
import type { LeaveBalance } from '../../leave-balance/types/leaveBalance.types';
import { AssignLeaveDialog, type AssignLeaveTarget } from '../components/AssignLeaveDialog';

const COLUMNS = [BALANCE_TYPE_COLUMN, ...BALANCE_COLUMNS];

/**
 * Leave → Assigned Leave (HR and admin): give leave days to one or many employees, change a balance and remove one nobody has used. Every balance the HR
 * scope reaches is listed, and a row opens its history. Nobody changes their own balance except Super Admin (the server's `can` flags say).
 */
export default function AssignedLeavePage() {
  const { can } = usePermission();
  const state = useBalanceListState(undefined);
  const [form, setForm] = useState<AssignLeaveTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<LeaveBalance | null>(null);
  const mutations = useAssignedLeaveMutations();
  const list = useAssignedLeaves(state.params, can(P.assignedLeave.view));
  const leaveTypes = useLeaveTypes({}, can(P.leaveType.view));
  const sections = balanceFilterSections(leaveTypes.data, true);
  const chips = describeFilters(sections, state.filters);
  const rows = list.data?.data ?? [];
  const mayEdit = can(P.assignedLeave.edit);
  const mayDelete = can(P.assignedLeave.delete);

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Leave balance deleted.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<LeaveBalance>
      live={LEAVE_LIVE}
      title="Assigned Leave" searchText={state.searchText} onSearch={state.setSearchText} onOpenFilter={() => state.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => state.setFilters((previous) => ({ ...previous, [key]: undefined }))} onClearFilters={() => { state.setFilters({}); state.setSearchText(''); }}
      createLabel="Assign Leave" onCreate={can(P.assignedLeave.create) ? () => setForm({ mode: 'assign' }) : undefined}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={BALANCE_EMPLOYEE_COLUMN} columns={COLUMNS} quickFilters={<QuickFilters label="Leave types" items={leaveTypeQuickFilters(leaveTypes.data)} values={state.filters} onToggle={state.toggleFilter} />}
      emptyTitle="No assigned leave found" onRowClick={(row) => setViewing(row.id)}
      actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32}
      rowActions={rows.some((row) => (mayEdit && row.can.edit) || (mayDelete && row.can.delete)) ? (row) => (
        <>
          {mayEdit && row.can.edit && <RowActionButton label={`Edit ${row.leave_type.name} of ${row.employee.name}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayDelete && row.can.delete && <RowActionButton tone="danger" label={`Delete ${row.leave_type.name} of ${row.employee.name}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(list.data?.total ?? 0) > 0 && <Pagination page={state.page} perPage={state.perPage} total={list.data?.total ?? 0} onPage={state.setPage} onPerPage={state.setPerPage} />}
    >
      <FilterDrawer open={state.filterOpen} onOpenChange={state.setFilterOpen} title="Filter Assigned Leave" sections={sections} values={state.filters} onApply={(values) => { state.setFilters(values); state.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={`${viewed.employee.name} · ${viewed.leave_type.name}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([BALANCE_EMPLOYEE_COLUMN, ...COLUMNS], viewed)}
          actions={[
            mayEdit && viewed.can.edit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
          <BalanceLedger balanceId={viewed.id} />
        </RecordDetailDialog>
      )}
      <AssignLeaveDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deleting} message={deleting ? `Are you sure you want to delete the ${deleting.leave_type.name} balance of ${deleting.employee.name}? This cannot be undone.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
