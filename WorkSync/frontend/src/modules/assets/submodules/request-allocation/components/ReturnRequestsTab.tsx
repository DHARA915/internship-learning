import { useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useAssetReturns, useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { ActionDialog } from '@/components/common/ActionDialog';
import { rejectPrompt } from '@/components/common/actionText';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { RETURN_COLUMNS, RETURN_PRIMARY_COLUMN } from '../constants/requestAllocation.columns';
import { CONDITION_OUTCOME, RETURN_CHIPS, RETURN_STATUS } from '../constants/requestAllocation.status';
import type { AssetReturn } from '../types/requestAllocation.types';
import { DetailLine, PhotoLink } from './DecisionExtra';
import { ASSETS_LIVE } from '../../../shared/assets.live';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'assets.request-allocation.returns';


/** Request and Allocation → Return Requests: the assets employees give back. A row opens its details, where HR manager and Admin accept or reject; HR executive only looks. */
export function ReturnRequestsTab({ tabs }: { tabs: ReactNode }) {
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [accepting, setAccepting] = useState<AssetReturn | null>(null);
  const [rejecting, setRejecting] = useState<AssetReturn | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const mutations = useRequestAllocationMutations();
  const returns = useAssetReturns({ status: filters.status || undefined, search: search || undefined, page: list.page, per_page: list.perPage });
  const rows = returns.data?.data ?? [];
  const mayDecide = rows.some((row) => row.can.approve);

  const accept = () => {
    if (!accepting) return;
    const row = accepting;
    mutations.approveReturn.mutate(row.id, {
      onSuccess: () => toast.success(`Return accepted. ${row.serial_no} is ${row.return_condition === 'healthy' || row.return_condition === 'minor' ? 'back in stock' : row.return_condition === 'major' ? 'marked Damaged' : 'marked Lost'}.`),
      onError: (error) => toast.error(error.message),
      onSettled: () => setAccepting(null),
    });
  };
  const reject = (reason: string) => {
    if (!rejecting) return;
    mutations.rejectReturn.mutate({ id: rejecting.id, reason }, {
      onSuccess: () => toast.success('Return rejected. The asset stays with the employee.'), onError: (error) => toast.error(error.message), onSettled: () => setRejecting(null),
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<AssetReturn>
      live={ASSETS_LIVE} columnsKey="assets.returns" hiddenColumns={['assigned_at']} title="Request and Allocation" tabs={tabs} searchText={searchText} onSearch={setSearchText}
      rows={rows} loading={returns.isPending} error={returns.isError ? (returns.error as Error) : null} onRetry={() => void returns.refetch()}
      primaryColumn={RETURN_PRIMARY_COLUMN} columns={RETURN_COLUMNS} rowAccent={(row) => STATE_LOOK[RETURN_STATUS[row.status].state].edge} emptyTitle="No return requests found" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={RETURN_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (mayDecide ? 64 : 0) + 28}
      rowActions={mayDecide ? (row) => (row.can.approve ? (
        <>
          <RowActionButton tone="success" label={`Accept return of ${row.employee.name}`} onClick={() => setAccepting(row)}><Check /></RowActionButton>
          <RowActionButton tone="danger" label={`Reject return of ${row.employee.name}`} onClick={() => setRejecting(row)}><X /></RowActionButton>
        </>
      ) : <><RowActionSpacer /><RowActionSpacer /></>) : undefined}
      pagination={(returns.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={returns.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      {viewed && (
        <RecordDetailDialog title={`${viewed.employee.name} · ${viewed.asset_name}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([RETURN_PRIMARY_COLUMN, ...RETURN_COLUMNS], viewed)}
          actions={[
            viewed.can.approve && { label: 'Accept', tone: 'success', onClick: () => { setViewing(null); setAccepting(viewed); } },
            viewed.can.reject && { label: 'Reject', variant: 'destructive', onClick: () => { setViewing(null); setRejecting(viewed); } },
          ]}>
          <div className="mt-3 grid gap-1.5">
            {viewed.note && <DetailLine label="Note">{viewed.note}</DetailLine>}
            {viewed.status === 'requested' && <DetailLine label="If accepted">{CONDITION_OUTCOME[viewed.return_condition]}</DetailLine>}
            {viewed.decision_reason && <DetailLine label="Rejection reason">{viewed.decision_reason}</DetailLine>}
            <PhotoLink url={viewed.image_url} label="View condition photo" />
          </div>
        </RecordDetailDialog>
      )}
      <ActionDialog open={!!accepting} title="Accept Return" confirmLabel="Accept" busy={mutations.approveReturn.isPending} onConfirm={accept} onOpenChange={(open) => !open && setAccepting(null)}
        message={accepting ? `Are you sure you want to accept the return of ${accepting.asset_name} (${accepting.serial_no}) from ${accepting.employee.name}? ${CONDITION_OUTCOME[accepting.return_condition]}` : ''} />
      <ActionDialog open={!!rejecting} {...rejectPrompt(1, 'return')} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={mutations.rejectReturn.isPending}
        onConfirm={reject} onOpenChange={(open) => !open && setRejecting(null)} />
    </ListPage>
  );
}
