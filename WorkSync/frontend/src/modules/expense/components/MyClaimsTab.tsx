import { useState, type ReactNode } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useListValue } from '@/hooks/store/useListValue';
import { useExpenseClaimMutations, useMyClaims } from '@/hooks/queries/expense/useExpenseClaims';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { MY_CLAIM_COLUMNS, MY_CLAIM_PRIMARY_COLUMN } from '../constants/claim.columns';
import { CLAIM_CHIPS, CLAIM_STATUS } from '../constants/claim.status';
import type { ExpenseClaim } from '../types/expenseClaim.types';
import { ClaimFormDialog, type ClaimFormTarget } from './ClaimFormDialog';
import { ClaimItemsDetail } from './ClaimItemsDetail';

const LIST_KEY = 'expense.claims.mine';

/** Expense Claims → My Claims: the signed-in employee's own claims. New Claim; edit and delete only while a claim is Pending. */
export default function MyClaimsTab({ tabs }: { tabs: ReactNode }) {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<ClaimFormTarget>(null);
  const [removing, setRemoving] = useState<ExpenseClaim | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const mutations = useExpenseClaimMutations();
  const claims = useMyClaims({ status: filters.status || undefined, search: search || undefined, page: list.page, per_page: list.perPage });
  const rows = claims.data?.data ?? [];
  const mayEdit = rows.some((row) => row.can.edit);
  const mayDelete = rows.some((row) => row.can.delete);

  const remove = () => {
    if (!removing) return;
    mutations.remove.mutate(removing.id, {
      onSuccess: () => toast.success(`Claim ${removing.claim_no} deleted.`),
      onError: (error) => toast.error(error.message),
      onSettled: () => setRemoving(null),
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<ExpenseClaim>
      columnsKey="expense.my-claims" title="Expense Claims" tabs={tabs} searchText={searchText} onSearch={setSearchText}
      createLabel="New Claim" onCreate={can(P.myExpenseClaim.create) ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={claims.isPending} error={claims.isError ? (claims.error as Error) : null} onRetry={() => void claims.refetch()}
      primaryColumn={MY_CLAIM_PRIMARY_COLUMN} columns={MY_CLAIM_COLUMNS} rowAccent={(row) => STATE_LOOK[CLAIM_STATUS[row.status].state].edge}
      emptyTitle="You have not made any expense claim" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={CLAIM_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32 + 28}
      rowActions={mayEdit || mayDelete ? (row) => (
        <>
          {mayEdit && (row.can.edit ? <RowActionButton label={`Edit claim ${row.claim_no}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton> : <RowActionSpacer />)}
          {mayDelete && (row.can.delete ? <RowActionButton tone="danger" label={`Delete claim ${row.claim_no}`} onClick={() => setRemoving(row)}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
        </>
      ) : undefined}
      pagination={(claims.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={claims.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      {viewed && (
        <RecordDetailDialog title={`${viewed.claim_no} · ${viewed.title}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([MY_CLAIM_PRIMARY_COLUMN, ...MY_CLAIM_COLUMNS], viewed)}
          actions={[
            viewed.can.edit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setRemoving(viewed); } },
          ]}>
          <ClaimItemsDetail claim={viewed} />
        </RecordDetailDialog>
      )}
      <ClaimFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!removing} confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setRemoving(null)}
        message={removing ? `Are you sure you want to delete claim ${removing.claim_no}? This cannot be undone.` : ''} />
    </ListPage>
  );
}