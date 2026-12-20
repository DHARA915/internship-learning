import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useHolidayMutations, useHolidayUsage, useHolidays } from '@/hooks/queries/leave/useLeaveConfiguration';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { LEAVE_LIVE } from '../../../shared/leave.format';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { HolidayAudience } from '../components/HolidayAudience';
import type { Holiday } from '../types/holiday.types';
import { HOLIDAY_COLUMNS, HOLIDAY_PRIMARY_COLUMN, holidayFilterSections } from '../constants/holiday.columns';
import { HolidayFormDialog, type HolidayFormTarget } from '../components/HolidayFormDialog';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'leave.holidays';

/** Leave → Holidays: the public holidays. Everyone reads them; HR maintains them. A recurring holiday repeats every year on the same dates. */
export default function HolidaysPage() {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useListValue<FilterValues>(LIST_KEY, 'filters', {});
  const [filterOpen, setFilterOpen] = useState(false);
  const [form, setForm] = useState<HolidayFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const mutations = useHolidayMutations();
  const usage = useHolidayUsage(deleting?.id ?? null);
  const sections = useMemo(holidayFilterSections, []);

  const list = useHolidays(useMemo(() => ({ search: search || undefined, year: filters.year || undefined }), [search, filters]), can(P.holiday.view));
  const chips = describeFilters(sections, filters);
  const mayEdit = can(P.holiday.edit);
  const mayDelete = can(P.holiday.delete);

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Holiday deleted.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = (list.data ?? []).find((row) => row.id === viewing);
  return (
    <ListPage<Holiday>
      live={LEAVE_LIVE}
      title="Holidays" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => setFilters((previous) => ({ ...previous, [key]: undefined }))} onClearFilters={() => { setFilters({}); setSearchText(''); }}
      createLabel="Create" onCreate={can(P.holiday.create) ? () => setForm({ mode: 'create' }) : undefined}
      rows={list.data ?? []} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={HOLIDAY_PRIMARY_COLUMN} columns={HOLIDAY_COLUMNS} emptyTitle="No holidays found" actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32} onRowClick={(row) => setViewing(row.id)}
      rowActions={(mayEdit || mayDelete) ? (row) => (
        <>
          {mayEdit && <RowActionButton label={`Edit ${row.name}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayDelete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Holidays" sections={sections} values={filters} onApply={(values) => { setFilters(values); setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav((list.data ?? []), viewed, setViewing)}
          facts={factsFromColumns([HOLIDAY_PRIMARY_COLUMN, ...HOLIDAY_COLUMNS], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
          <HolidayAudience holiday={viewed} />
        </RecordDetailDialog>
      )}
      <HolidayFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
