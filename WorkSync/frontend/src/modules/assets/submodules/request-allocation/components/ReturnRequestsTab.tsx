import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useAssetReturns, useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { ActionDialog } from '@/components/common/ActionDialog';
import { rejectPrompt } from '@/components/common/actionText';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { RETURN_COLUMNS, RETURN_PRIMARY_COLUMN } from '../constants/requestAllocation.columns';
import { CONDITION_OUTCOME, RETURN_CHIPS } from '../constants/requestAllocation.status';
import type { AssetReturn } from '../types/requestAllocation.types';
import { DetailLine, PhotoLink } from './DecisionExtra';

const LIVE = { topic: LIVE_TOPICS.assets, queryKey: queryKeys.assets.all } as const;

/** Request and Allocation → Return Requests: the assets employees give back. A row opens its details, where HR manager and Admin accept or reject; HR executive only looks. */
export function ReturnRequestsTab({ tabs }: { tabs: ReactNode }) {
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(search);
  const { filters } = list;
  const [rejecting, setRejecting] = useState<AssetReturn | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const mutations = useRequestAllocationMutations();
  const returns = useAssetReturns({ status: filters.status || undefined, search: search || undefined, page: list.page, per_page: list.perPage });
  const rows = returns.data?.data ?? [];

  const accept = (row: AssetReturn) => mutations.approveReturn.mutate(row.id, {
    onSuccess: () => { toast.success(`Return accepted. ${row.serial_no} is ${row.return_condition === 'healthy' || row.return_condition === 'minor' ? 'back in stock' : row.return_condition === 'major' ? 'marked Damaged' : 'marked Lost'}.`); setViewing(null); },
    onError: (error) => toast.error(error.message),
  });
  const reject = (reason: string) => {
    if (!rejecting) return;
    mutations.rejectReturn.mutate({ id: rejecting.id, reason }, {
      onSuccess: () => toast.success('Return rejected. The asset stays with the employee.'), onError: (error) => toast.error(error.message), onSettled: () => setRejecting(null),
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<AssetReturn>
      live={LIVE} columnsKey="assets.returns" hiddenColumns={['assigned_at']} title="Request and Allocation" tabs={tabs} searchText={searchText} onSearch={setSearchText}
      rows={rows} loading={returns.isPending} error={returns.isError ? (returns.error as Error) : null} onRetry={() => void returns.refetch()}
      primaryColumn={RETURN_PRIMARY_COLUMN} columns={RETURN_COLUMNS} emptyTitle="No return requests found" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={RETURN_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      pagination={(returns.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={returns.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      {viewed && (
        <RecordDetailDialog title={`${viewed.employee.name} · ${viewed.asset_name}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([RETURN_PRIMARY_COLUMN, ...RETURN_COLUMNS], viewed)}
          actions={[
            viewed.can.approve && { label: 'Accept', tone: 'success', disabled: mutations.approveReturn.isPending, onClick: () => accept(viewed) },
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
      <ActionDialog open={!!rejecting} {...rejectPrompt(1, 'return')} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={mutations.rejectReturn.isPending}
        onConfirm={reject} onOpenChange={(open) => !open && setRejecting(null)} />
    </ListPage>
  );
}
