import { useState, type ReactNode } from 'react';
import { BadgeCheck, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useListValue } from '@/hooks/store/useListValue';
import { useClaimApprovals, useExpenseClaimMutations } from '@/hooks/queries/expense/useExpenseClaims';
import { ActionDialog } from '@/components/common/ActionDialog';
import { rejectPrompt } from '@/components/common/actionText';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { APPROVAL_COLUMNS, APPROVAL_PRIMARY_COLUMN, claimAmount } from '../constants/claim.columns';
import { CLAIM_CHIPS, CLAIM_STATUS } from '../constants/claim.status';
import type { ExpenseClaim } from '../types/expenseClaim.types';
import { ClaimItemsDetail } from './ClaimItemsDetail';
import { MarkPaidDialog } from './MarkPaidDialog';

const LIST_KEY = 'expense.claims.approvals';

/**
 * Expense Claims → Approvals: the claims of the viewer's team (HR: everyone's, never their own). Approve or reject while Pending;
 * HR marks an Approved claim as paid.
 */
export default function ApprovalsTab({ tabs }: { tabs: ReactNode }) {
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [approving, setApproving] = useState<ExpenseClaim | null>(null);
  const [rejecting, setRejecting] = useState<ExpenseClaim | null>(null);
  const [paying, setPaying] = useState<ExpenseClaim | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const mutations = useExpenseClaimMutations();
  const claims = useClaimApprovals({ status: filters.status || undefined, search: search || undefined, page: list.page, per_page: list.perPage });
  const rows = claims.data?.data ?? [];
  const mayDecide = rows.some((row) => row.can.approve);
  const mayPay = rows.some((row) => row.can.pay);

  const approve = () => {
    if (!approving) return;
    mutations.approve.mutate(approving.id, {
      onSuccess: () => toast.success(`Claim ${approving.claim_no} of ${approving.employee.name} approved.`),
      onError: (error) => toast.error(error.message),
      onSettled: () => setApproving(null),
    });
  };
  const reject = (reason: string) => {
    if (!rejecting) return;
    mutations.reject.mutate({ id: rejecting.id, reason }, {
      onSuccess: () => toast.success(`Claim ${rejecting.claim_no} of ${rejecting.employee.name} rejected.`),
      onError: (error) => toast.error(error.message),
      onSettled: () => setRejecting(null),
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<ExpenseClaim>
      columnsKey="expense.approvals" title="Expense Claims" tabs={tabs} searchText={searchText} onSearch={setSearchText}
      rows={rows} loading={claims.isPending} error={claims.isError ? (claims.error as Error) : null} onRetry={() => void claims.refetch()}
      primaryColumn={APPROVAL_PRIMARY_COLUMN} columns={APPROVAL_COLUMNS} rowAccent={(row) => STATE_LOOK[CLAIM_STATUS[row.status].state].edge}
      emptyTitle="No expense claims to decide" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={CLAIM_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (mayDecide ? 64 : 0) + (mayPay ? 32 : 0) + 28}
      rowActions={mayDecide || mayPay ? (row) => (
        <>
          {mayDecide && (row.can.approve ? (
            <>
              <RowActionButton tone="success" label={`Approve claim ${row.claim_no}`} onClick={() => setApproving(row)}><Check /></RowActionButton>
              <RowActionButton tone="danger" label={`Reject claim ${row.claim_no}`} onClick={() => setRejecting(row)}><X /></RowActionButton>
            </>
          ) : <><RowActionSpacer /><RowActionSpacer /></>)}
          {mayPay && (row.can.pay ? <RowActionButton tone="success" label={`Mark claim ${row.claim_no} as paid`} onClick={() => setPaying(row)}><BadgeCheck /></RowActionButton> : <RowActionSpacer />)}
        </>
      ) : undefined}
      pagination={(claims.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={claims.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      {viewed && (
        <RecordDetailDialog title={`${viewed.employee.name} · ${viewed.claim_no}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([APPROVAL_PRIMARY_COLUMN, ...APPROVAL_COLUMNS], viewed)}
          actions={[
            viewed.can.approve && { label: 'Approve', tone: 'success', onClick: () => { setViewing(null); setApproving(viewed); } },
            viewed.can.reject && { label: 'Reject', variant: 'destructive', onClick: () => { setViewing(null); setRejecting(viewed); } },
            viewed.can.pay && { label: 'Mark As Paid', tone: 'success', onClick: () => { setViewing(null); setPaying(viewed); } },
          ]}>
          <ClaimItemsDetail claim={viewed} />
        </RecordDetailDialog>
      )}
      <ActionDialog open={!!approving} confirmLabel="Approve" busy={mutations.approve.isPending} onConfirm={approve} onOpenChange={(open) => !open && setApproving(null)}
        message={approving ? `Are you sure you want to approve claim ${approving.claim_no} of ${approving.employee.name} for ${claimAmount(approving)}?` : ''} />
      <ActionDialog open={!!rejecting} {...rejectPrompt(1, 'claim')} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={mutations.reject.isPending}
        onConfirm={reject} onOpenChange={(open) => !open && setRejecting(null)} />
      <MarkPaidDialog claim={paying} onClose={() => setPaying(null)} />
    </ListPage>
  );
}