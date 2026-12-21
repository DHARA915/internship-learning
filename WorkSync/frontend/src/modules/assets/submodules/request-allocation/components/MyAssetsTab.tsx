import { useState, type ReactNode } from 'react';
import { SquarePen, Trash2, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useMyAssets, useRequestAllocationMutations } from '@/hooks/queries/assets/useRequestAllocation';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { formatDate } from '@/utils/date';
import { MY_ASSET_COLUMNS, MY_ASSET_PRIMARY_COLUMN, myAssetName } from '../constants/requestAllocation.columns';
import { CONDITION_LABEL, MY_ASSET_CHIPS, MY_ASSET_RETURN_CHIP, MY_ASSET_STATUS } from '../constants/requestAllocation.status';
import type { MyAsset } from '../types/requestAllocation.types';
import { AssetRequestDialog, type AssetRequestTarget } from './AssetRequestDialog';
import { AssetReturnDialog, type AssetReturnTarget } from './AssetReturnDialog';
import { DetailLine, PhotoLink, RequestExtra } from './DecisionExtra';
import { ASSETS_LIVE } from '../../../shared/assets.live';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'assets.request-allocation.my-assets';

type Removal = { row: MyAsset; what: 'request' | 'return' } | null;

/**
 * Request and Allocation → My Assets: what the signed-in employee asked for and was given. Change or withdraw while waiting; Return a
 * confirmed asset; change or withdraw the return until HR decides. `embedded` is the Employee profile's own "Assets" tab (always the
 * viewer's own profile — this tab never shows on someone else's): no title, no surrounding tab switcher.
 */
export function MyAssetsTab({ tabs, embedded = false }: { tabs: ReactNode; embedded?: boolean }) {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<AssetRequestTarget>(null);
  const [returning, setReturning] = useState<AssetReturnTarget>(null);
  const [removing, setRemoving] = useState<Removal>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const mutations = useRequestAllocationMutations();
  const onlyReturns = filters.status === MY_ASSET_RETURN_CHIP;
  const requests = useMyAssets({ status: onlyReturns ? undefined : filters.status || undefined, return: onlyReturns ? 'any' : undefined, search: search || undefined, page: list.page, per_page: list.perPage });
  const rows = requests.data?.data ?? [];
  const mayEdit = rows.some((row) => row.can.edit || row.can.edit_return);
  const mayReturn = rows.some((row) => row.can.return);
  const mayDelete = rows.some((row) => row.can.delete || row.can.delete_return);

  const remove = () => {
    if (!removing) return;
    const { row, what } = removing;
    const done = { onSuccess: () => { toast.success(what === 'request' ? 'Asset request deleted.' : 'Return deleted. The asset stays with you.'); setRemoving(null); }, onError: (error: Error) => { toast.error(error.message); setRemoving(null); } };
    if (what === 'request') mutations.withdraw.mutate(row.id, done); else mutations.withdrawReturn.mutate(row.id, done);
  };
  const edit = (row: MyAsset) => (row.can.edit_return ? setReturning({ mode: 'edit', row }) : setForm({ mode: 'edit', row }));
  const startRemove = (row: MyAsset) => setRemoving({ row, what: row.can.delete_return ? 'return' : 'request' });

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<MyAsset>
      live={ASSETS_LIVE} columnsKey="assets.my-assets" title="Request and Allocation" embedded={embedded} tabs={embedded ? undefined : tabs} searchText={searchText} onSearch={setSearchText}
      createLabel="Request" onCreate={can(P.myAsset.create) ? () => setForm({ mode: 'ask' }) : undefined}
      rows={rows} loading={requests.isPending} error={requests.isError ? (requests.error as Error) : null} onRetry={() => void requests.refetch()}
      primaryColumn={MY_ASSET_PRIMARY_COLUMN} columns={MY_ASSET_COLUMNS} rowAccent={(row) => STATE_LOOK[MY_ASSET_STATUS[row.status].state].edge} emptyTitle="You have not asked for any asset" onRowClick={(row) => setViewing(row.id)}
      quickFilters={<QuickFilters label="Status" items={MY_ASSET_CHIPS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32 + (mayReturn ? 84 : 0) + 28}
      rowActions={mayEdit || mayReturn || mayDelete ? (row) => (
        <>
          {mayEdit && (row.can.edit || row.can.edit_return ? <RowActionButton label={`Edit ${row.category_name} request`} onClick={() => edit(row)}><SquarePen /></RowActionButton> : <RowActionSpacer />)}
          {mayDelete && (row.can.delete || row.can.delete_return ? <RowActionButton tone="danger" label={`Delete ${row.category_name} request`} onClick={() => startRemove(row)}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
          {row.can.return && (
            <Button variant="destructive" size="sm" className="h-7 gap-1 px-2.5" aria-label={`Return ${myAssetName(row)}`} onClick={() => setReturning({ mode: 'return', row })}>
              <Undo2 className="size-3.5" />Return
            </Button>
          )}
        </>
      ) : undefined}
      pagination={(requests.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={requests.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      {viewed && (
        <RecordDetailDialog title={myAssetName(viewed)} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([MY_ASSET_PRIMARY_COLUMN, ...MY_ASSET_COLUMNS], viewed)}
          actions={[
            viewed.can.return && { label: 'Return', variant: 'outline', onClick: () => { setViewing(null); setReturning({ mode: 'return', row: viewed }); } },
            (viewed.can.edit || viewed.can.edit_return) && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); edit(viewed); } },
            (viewed.can.delete || viewed.can.delete_return) && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); startRemove(viewed); } },
          ]}>
          <RequestExtra decidedBy={viewed.decided_by_name} decidedAt={viewed.decided_at} decisionReason={viewed.decision_reason} rejected={viewed.status === 'rejected'} />
          {viewed.allocation && <div className="mt-1.5"><PhotoLink url={viewed.allocation.image_url} label="View hand-over photo" /></div>}
          {viewed.return && (
            <div className="mt-3 grid gap-1.5 border-t border-border pt-3">
              <DetailLine label="Return">{CONDITION_LABEL[viewed.return.return_condition]} · {formatDate(viewed.return.return_date)}</DetailLine>
              {viewed.return.note && <DetailLine label="Note">{viewed.return.note}</DetailLine>}
              {viewed.return.decision_reason && <DetailLine label="Rejection reason">{viewed.return.decision_reason}</DetailLine>}
              <PhotoLink url={viewed.return.image_url} label="View condition photo" />
            </div>
          )}
        </RecordDetailDialog>
      )}
      <AssetRequestDialog target={form} onClose={() => setForm(null)} />
      <AssetReturnDialog target={returning} onClose={() => setReturning(null)} />
      <ActionDialog open={!!removing} confirmLabel="Delete" busy={mutations.withdraw.isPending || mutations.withdrawReturn.isPending} onConfirm={remove} onOpenChange={(open) => !open && setRemoving(null)}
        message={removing ? (removing.what === 'request'
          ? `Are you sure you want to delete your request for ${removing.row.category_name}? This cannot be undone.`
          : `Are you sure you want to delete your return of ${myAssetName(removing.row)}? The asset stays with you.`) : ''} />
    </ListPage>
  );
}
