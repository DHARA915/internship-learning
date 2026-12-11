import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useCompanyLeaveMutations, useCompanyLeaves } from '@/hooks/queries/leave/useLeaveConfiguration';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { LEAVE_LIVE } from '../../../shared/leave.format';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { describeWeeklyOff } from '../constants/companyLeave.options';
import type { CompanyLeave } from '../types/companyLeave.types';
import { COMPANY_LEAVE_COLUMNS, COMPANY_LEAVE_PRIMARY_COLUMN } from '../constants/companyLeave.columns';
import { CompanyLeaveFormDialog, type CompanyLeaveFormTarget } from '../components/CompanyLeaveFormDialog';

/** Leave → Company Leaves: the weekly offs (every Sunday, the 2nd and 4th Saturday ...). A leave type that skips weekly offs does not count these days. */
export default function CompanyLeavesPage() {
  const { can } = usePermission();
  const [form, setForm] = useState<CompanyLeaveFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<CompanyLeave | null>(null);
  const list = useCompanyLeaves(can(P.companyLeave.view));
  const mutations = useCompanyLeaveMutations();
  const mayEdit = can(P.companyLeave.edit);
  const mayDelete = can(P.companyLeave.delete);

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Weekly off deleted.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = (list.data ?? []).find((row) => row.id === viewing);
  return (
    <ListPage<CompanyLeave>
      live={LEAVE_LIVE}
      title="Company Leaves" createLabel="Create" onCreate={can(P.companyLeave.create) ? () => setForm({ mode: 'create' }) : undefined}
      rows={list.data ?? []} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={COMPANY_LEAVE_PRIMARY_COLUMN} columns={COMPANY_LEAVE_COLUMNS} emptyTitle="No weekly offs yet" actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32} onRowClick={(row) => setViewing(row.id)}
      rowActions={(mayEdit || mayDelete) ? (row) => (
        <>
          {mayEdit && <RowActionButton label={`Edit ${describeWeeklyOff(row)}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayDelete && <RowActionButton tone="danger" label={`Delete ${describeWeeklyOff(row)}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      {viewed && (
        <RecordDetailDialog title={describeWeeklyOff(viewed)} size="lg" onClose={() => setViewing(null)} nav={detailNav((list.data ?? []), viewed, setViewing)}
          facts={factsFromColumns(COMPANY_LEAVE_COLUMNS, viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
        </RecordDetailDialog>
      )}
      <CompanyLeaveFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deleting} message={deleting ? `Are you sure you want to delete the weekly off ${describeWeeklyOff(deleting)}? This cannot be undone.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
