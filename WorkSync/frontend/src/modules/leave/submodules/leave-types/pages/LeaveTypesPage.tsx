import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLeaveTypeMutations, useLeaveTypeUsage, useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { statusToggleColumn } from '@/components/common/statusToggleColumn';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { LEAVE_LIVE } from '../../../shared/leave.format';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import type { LeaveType, LeaveTypeParams } from '../types/leaveType.types';
import { LEAVE_TYPE_COLUMNS, LEAVE_TYPE_FILTER_SECTIONS, LEAVE_TYPE_PRIMARY_COLUMN } from '../constants/leaveType.columns';
import { LeaveTypeFormDialog, type LeaveTypeFormTarget } from '../components/LeaveTypeFormDialog';
import { STATE_LOOK } from '@/components/common/stateColors';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'leave.leave-types';

/**
 * Leave → Leave Types: what employees can take and the rules around it. HR Manager maintains them; everyone can read them. A type that should no
 * longer be offered is made inactive with its switch (kept for past leave), and only deleted when nothing depends on it.
 */
export default function LeaveTypesPage() {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useListValue<FilterValues>(LIST_KEY, 'filters', {});
  const [filterOpen, setFilterOpen] = useState(false);
  const [form, setForm] = useState<LeaveTypeFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<LeaveType | null>(null);
  const [deactivating, setDeactivating] = useState<{ row: LeaveType; usedBy: string } | null>(null);
  const mutations = useLeaveTypeMutations();
  const usage = useLeaveTypeUsage(deleting?.id ?? null);

  const params: LeaveTypeParams = useMemo(() => ({ search: search || undefined, payment: filters.payment || undefined, is_active: filters.is_active || undefined }), [search, filters]);
  const list = useLeaveTypes(params, can(P.leaveType.view));
  const chips = describeFilters(LEAVE_TYPE_FILTER_SECTIONS, filters);
  const rows = list.data ?? [];
  const mayEdit = can(P.leaveType.edit);
  const mayDelete = can(P.leaveType.delete);

  const fail = (error: Error) => toast.error(error.message);
  const changeActive = (row: LeaveType, isActive: boolean) => mutations.setActive.mutate({ id: row.id, isActive },
    { onSuccess: () => { toast.success(isActive ? 'Leave type made active.' : 'Leave type made inactive.'); setDeactivating(null); }, onError: (error) => { fail(error); setDeactivating(null); } });
  /** Making a type that balances or requests use inactive asks first; one nobody uses, or making one active again, goes straight through. */
  const requestChange = (row: LeaveType, isActive: boolean) => {
    const balances = row.balance_count ?? 0;
    const requests = row.request_count ?? 0;
    if (isActive || (!balances && !requests)) return changeActive(row, isActive);
    const used = [balances && `${balances} employee ${balances === 1 ? 'balance' : 'balances'}`, requests && `${requests} leave ${requests === 1 ? 'request' : 'requests'}`].filter(Boolean);
    return setDeactivating({ row, usedBy: used.join(' and ') });
  };
  const columns = useMemo(() => LEAVE_TYPE_COLUMNS.map((column) => (column.key === 'is_active'
    ? statusToggleColumn<LeaveType>({ canEdit: mayEdit, busy: mutations.setActive.isPending, nameOf: (row) => row.name, onChange: requestChange })
    : column)), [mayEdit, mutations.setActive.isPending]); // eslint-disable-line react-hooks/exhaustive-deps
  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, { onSuccess: () => { toast.success('Leave type deleted.'); setDeleting(null); }, onError: (error) => { fail(error); setDeleting(null); } });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<LeaveType>
      live={LEAVE_LIVE} columnsKey="leave.leave-types"
      title="Leave Types" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => setFilters((previous) => ({ ...previous, [key]: undefined }))} onClearFilters={() => { setFilters({}); setSearchText(''); }}
      createLabel="Create" onCreate={can(P.leaveType.create) ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={LEAVE_TYPE_PRIMARY_COLUMN} columns={columns} rowAccent={(row) => STATE_LOOK[row.is_active ? 'confirmed' : 'none'].edge} emptyTitle="No leave types found"
      actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32} onRowClick={(row) => setViewing(row.id)}
      rowActions={(mayEdit || mayDelete) ? (row) => (
        <>
          {mayEdit && <RowActionButton label={`Edit ${row.name}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayDelete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Leave Types" sections={LEAVE_TYPE_FILTER_SECTIONS} values={filters} onApply={(values) => { setFilters(values); setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([LEAVE_TYPE_PRIMARY_COLUMN, ...columns], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
          {viewed.description && <section aria-label="Description"><h3 className="mb-1 text-sm font-semibold">Description</h3><p className="text-sm text-text-soft">{viewed.description}</p></section>}
        </RecordDetailDialog>
      )}
      <LeaveTypeFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deactivating} confirmLabel="Yes, make inactive" busy={mutations.setActive.isPending}
        message={`${deactivating?.row.name ?? ''} is used by ${deactivating?.usedBy ?? ''}. They keep it and the history stays, but nobody can choose it for new leave or assign it. Make it inactive?`}
        onConfirm={() => deactivating && changeActive(deactivating.row, false)} onOpenChange={(open) => !open && setDeactivating(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
