import { useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useAssetRequests, useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { ActionDialog } from '@/components/common/ActionDialog';
import { rejectPrompt } from '@/components/common/actionText';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { REQUEST_COLUMNS, REQUEST_PRIMARY_COLUMN } from '../constants/requestAllocation.columns';
import { REQUEST_CHIPS, REQUEST_STATUS } from '../constants/requestAllocation.status';
import type { AssetRequest } from '../types/requestAllocation.types';
import { ApproveRequestDialog } from './ApproveRequestDialog';
import { PhotoLink, RequestExtra } from './DecisionExtra';
import { ASSETS_LIVE } from '../../../shared/assets.live';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'assets.request-allocation.requests';


/** Request and Allocation → Asset Requests: everyone's requests. HR manager and Admin give a unit (asset, then serial number) or reject with a reason; HR executive only looks. */
export function AssetRequestsTab({ tabs }: { tabs: ReactNode }) {
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [approving, setApproving] = useState<AssetRequest | null>(null);
  const [rejecting, setRejecting] = useState<AssetRequest | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const mutations = useRequestAllocationMutations();
  const requests = useAssetRequests({ status: filters.status || undefined, search: search || undefined, page: list.page, per_page: list.perPage });
  const rows = requests.data?.data ?? [];
  const mayDecide = rows.some((row) => row.can.approve);

  const reject = (reason: string) => {
    if (!rejecting) return;
    mutations.rejectRequest.mutate({ id: rejecting.id, reason }, {
      onSuccess: () => toast.success(`Request of ${rejecting.employee.name} rejected.`), onError: (error) => toast.error(error.message), onSettled: () => setRejecting(null),
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<AssetRequest>
      live={ASSETS_LIVE} columnsKey="assets.requests" hiddenColumns={['created_at']} title="Request and Allocation" tabs={tabs} searchText={searchText} onSearch={setSearchText}
      rows={rows} loading={requests.isPending} error={requests.isError ? (requests.error as Error) : null} onRetry={() => void requests.refetch()}
      primaryColumn={REQUEST_PRIMARY_COLUMN} columns={REQUEST_COLUMNS} rowAccent={(row) => STATE_LOOK[REQUEST_STATUS[row.status].state].edge} emptyTitle="No asset requests found" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={REQUEST_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (mayDecide ? 64 : 0) + 28}
      rowActions={mayDecide ? (row) => (row.can.approve ? (
        <>
          <RowActionButton tone="success" label={`Give asset to ${row.employee.name}`} onClick={() => setApproving(row)}><Check /></RowActionButton>
          <RowActionButton tone="danger" label={`Reject request of ${row.employee.name}`} onClick={() => setRejecting(row)}><X /></RowActionButton>
        </>
      ) : <><RowActionSpacer /><RowActionSpacer /></>) : undefined}
      pagination={(requests.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={requests.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      {viewed && (
        <RecordDetailDialog title={`${viewed.employee.name} · ${viewed.category_name}`} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([REQUEST_PRIMARY_COLUMN, ...REQUEST_COLUMNS], viewed)}
          actions={[
            viewed.can.approve && { label: 'Give Asset', tone: 'success', onClick: () => { setViewing(null); setApproving(viewed); } },
            viewed.can.reject && { label: 'Reject', variant: 'destructive', onClick: () => { setViewing(null); setRejecting(viewed); } },
          ]}>
          <RequestExtra description={viewed.description} decidedBy={viewed.decided_by_name} decidedAt={viewed.decided_at} decisionReason={viewed.decision_reason} rejected={viewed.status === 'rejected'} />
          {viewed.allocation && <div className="mt-1.5"><PhotoLink url={viewed.allocation.image_url} label="View hand-over photo" /></div>}
        </RecordDetailDialog>
      )}
      <ApproveRequestDialog request={approving} onClose={() => setApproving(null)} />
      <ActionDialog open={!!rejecting} {...rejectPrompt(1, 'request')} confirmLabel="Reject" tone="danger" reason={{ label: 'Reject Reason' }} busy={mutations.rejectRequest.isPending}
        onConfirm={reject} onOpenChange={(open) => !open && setRejecting(null)} />
    </ListPage>
  );
}
