import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useRestrictedPeriodMutations, useRestrictedPeriodUsage, useRestrictedPeriods } from '@/hooks/queries/leave/useLeaveConfiguration';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { LEAVE_LIVE } from '../../../shared/leave.format';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import type { RestrictedPeriod } from '../types/restrictedPeriod.types';
import { RESTRICTED_PERIOD_COLUMNS, RESTRICTED_PERIOD_PRIMARY_COLUMN, restrictedPeriodFilterSections } from '../constants/restrictedPeriod.columns';
import { RestrictedPeriodFormDialog, type RestrictedPeriodFormTarget } from '../components/RestrictedPeriodFormDialog';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'leave.restricted-leave';

/** Leave → Restricted Leave: dates when leave cannot be taken, for everyone or for chosen departments and job positions. Everyone reads them; HR maintains them. */
export default function RestrictedLeavePage() {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useListValue<FilterValues>(LIST_KEY, 'filters', {});
  const [filterOpen, setFilterOpen] = useState(false);
  const [form, setForm] = useState<RestrictedPeriodFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<RestrictedPeriod | null>(null);
  const mutations = useRestrictedPeriodMutations();
  const usage = useRestrictedPeriodUsage(deleting?.id ?? null);
  const sections = useMemo(restrictedPeriodFilterSections, []);

  const list = useRestrictedPeriods(useMemo(() => ({ search: search || undefined, year: filters.year || undefined }), [search, filters]), can(P.restrictedPeriod.view));
  const chips = describeFilters(sections, filters);
  const mayEdit = can(P.restrictedPeriod.edit);
  const mayDelete = can(P.restrictedPeriod.delete);

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Restricted leave period deleted.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = (list.data ?? []).find((row) => row.id === viewing);
  return (
    <ListPage<RestrictedPeriod>
      live={LEAVE_LIVE}
      title="Restricted Leave" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => setFilters((previous) => ({ ...previous, [key]: undefined }))} onClearFilters={() => { setFilters({}); setSearchText(''); }}
      createLabel="Create" onCreate={can(P.restrictedPeriod.create) ? () => setForm({ mode: 'create' }) : undefined}
      rows={list.data ?? []} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={RESTRICTED_PERIOD_PRIMARY_COLUMN} columns={RESTRICTED_PERIOD_COLUMNS} emptyTitle="No restricted leave periods found" actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32} onRowClick={(row) => setViewing(row.id)}
      rowActions={(mayEdit || mayDelete) ? (row) => (
        <>
          {mayEdit && <RowActionButton label={`Edit ${row.title}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayDelete && <RowActionButton tone="danger" label={`Delete ${row.title}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Restricted Leave" sections={sections} values={filters} onApply={(values) => { setFilters(values); setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="lg" onClose={() => setViewing(null)} nav={detailNav((list.data ?? []), viewed, setViewing)}
          facts={factsFromColumns([RESTRICTED_PERIOD_PRIMARY_COLUMN, ...RESTRICTED_PERIOD_COLUMNS], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
        </RecordDetailDialog>
      )}
      <RestrictedPeriodFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
