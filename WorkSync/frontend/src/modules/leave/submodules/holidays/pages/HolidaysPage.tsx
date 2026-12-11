import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useHolidayMutations, useHolidays } from '@/hooks/queries/leave/useLeaveConfiguration';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { Button } from '@/components/ui/button';
import { LeaveConfigPage } from '../../../shared/LeaveConfigPage';
import { LeaveDetailDialog } from '../../../shared/LeaveDetailDialog';
import { HolidayAudience } from '../components/HolidayAudience';
import type { Holiday } from '../types/holiday.types';
import { HOLIDAY_COLUMNS, HOLIDAY_PRIMARY_COLUMN, holidayFilterSections } from '../constants/holiday.columns';
import { HolidayFormDialog, type HolidayFormTarget } from '../components/HolidayFormDialog';

/** Leave → Holidays: the public holidays. Everyone reads them; HR maintains them. A recurring holiday repeats every year on the same dates. */
export default function HolidaysPage() {
  const { can } = usePermission();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useState<FilterValues>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [form, setForm] = useState<HolidayFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const mutations = useHolidayMutations();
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

  return (
    <LeaveConfigPage<Holiday>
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
      <LeaveDetailDialog<Holiday>
        rows={list.data ?? []} currentId={viewing} onNavigate={setViewing} onClose={() => setViewing(null)} title={(row) => row.name} primaryColumn={HOLIDAY_PRIMARY_COLUMN} columns={HOLIDAY_COLUMNS}
        extra={(row) => <HolidayAudience holiday={row} />}
        footer={(row) => (
          <>
            {mayEdit && <Button variant="outline" onClick={() => { setViewing(null); setForm({ mode: 'edit', row }); }}>Edit</Button>}
            {mayDelete && <Button variant="destructive" onClick={() => { setViewing(null); setDeleting(row); }}>Delete</Button>}
          </>
        )}
      />
      <HolidayFormDialog target={form} onClose={() => setForm(null)} />
      <ConfirmDialog open={!!deleting} message={deleting ? `Are you sure you want to delete the holiday ${deleting.name}? This cannot be undone.` : ''}
        confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </LeaveConfigPage>
  );
}
