import { useMemo, useState, type ReactNode } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useSalaryStructure, useSalaryStructureMutations, useSalaryStructures } from '@/hooks/queries/payroll/useSalaryStructures';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { statusToggleColumn } from '@/components/common/statusToggleColumn';
import { SALARY_STRUCTURE_COLUMNS, SALARY_STRUCTURE_PRIMARY_COLUMN } from '../constants/salaryStructure.columns';
import { SalaryStructureFormDialog, type SalaryStructureFormTarget } from './SalaryStructureFormDialog';
import { StructureComponentsList } from './StructureComponentsList';
import type { SalaryStructure } from '../types/salaryStructure.types';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'payroll.configuration.salary-structures';

const STATUS_CHIPS: QuickFilter[] = [
  { key: 'active', value: 'true', label: 'Active', dot: 'bg-success' },
  { key: 'active', value: 'false', label: 'Inactive', dot: 'bg-text-soft' },
];

/** The details window's body: the structure's components with their rules (loaded when the window opens). */
function StructureDetails({ id }: { id: number }) {
  const detail = useSalaryStructure(id);
  if (!detail.data) return <p className="text-sm text-text-soft">Loading the components…</p>;
  const { lines, used_in: usedIn } = detail.data;
  return (
    <div className="grid gap-3">
      {usedIn.length > 0 && <p className="text-sm text-text-soft">Used in {usedIn.map((use) => `${use.count} ${use.label}`).join(' and ')}.</p>}
      <StructureComponentsList lines={lines} />
    </div>
  );
}

/**
 * Payroll → Configuration → Salary Structures tab: the bundles of allowances and deductions a contract uses. HR executive reads; HR manager and Admin create, edit,
 * switch Active / Inactive and delete. An inactive structure can't be picked for new contracts but the contracts that have it keep it; one a contract uses can't be deleted.
 */
export function SalaryStructuresPanel({ tabs }: { tabs: ReactNode }) {
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText, 300);
  const [active, setActive] = useListValue<string | undefined>(LIST_KEY, 'active', undefined);
  const [form, setForm] = useState<SalaryStructureFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<SalaryStructure | null>(null);
  const [deactivating, setDeactivating] = useState<SalaryStructure | null>(null);
  const mutations = useSalaryStructureMutations();

  const params = useMemo(() => ({ search: search || undefined, active: active as 'true' | 'false' | undefined }), [search, active]);
  const list = useSalaryStructures(params, can(P.salaryStructure.view));
  const rows = list.data ?? [];
  const mayEdit = can(P.salaryStructure.edit);
  const mayDelete = can(P.salaryStructure.delete);

  const fail = (error: Error) => toast.error(error.message);
  const changeActive = (row: SalaryStructure, isActive: boolean) => mutations.setActive.mutate({ id: row.id, isActive },
    { onSuccess: () => { toast.success(isActive ? 'Made active.' : 'Made inactive.'); setDeactivating(null); }, onError: (error) => { fail(error); setDeactivating(null); } });
  /** Making a structure that contracts use inactive asks first; one nobody uses, or making one active again, goes straight through. */
  const requestChange = (row: SalaryStructure, isActive: boolean) => (!isActive && row.contract_count > 0 ? setDeactivating(row) : changeActive(row, isActive));
  const columns = useMemo(() => SALARY_STRUCTURE_COLUMNS.map((column) => (column.key === 'is_active'
    ? statusToggleColumn<SalaryStructure>({ canEdit: mayEdit, busy: mutations.setActive.isPending, nameOf: (row) => row.name, onChange: requestChange })
    : column)), [mayEdit, mutations.setActive.isPending]); // eslint-disable-line react-hooks/exhaustive-deps
  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, { onSuccess: () => { toast.success('Deleted.'); setDeleting(null); }, onError: (error) => { fail(error); setDeleting(null); } });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<SalaryStructure>
      live={{ topic: LIVE_TOPICS.payroll, queryKey: queryKeys.payroll.all }} columnsKey="payroll.salary-structures"
      title="Payroll Configuration" searchText={searchText} onSearch={setSearchText} searchPlaceholder="Search salary structures"
      onClearFilters={() => { setActive(undefined); setSearchText(''); }}
      createLabel="Create" onCreate={can(P.salaryStructure.create) ? () => setForm({ mode: 'create' }) : undefined}
      tabs={tabs}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ active }} onToggle={(_key, value) => setActive((previous) => (previous === value ? undefined : value))} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={SALARY_STRUCTURE_PRIMARY_COLUMN} columns={columns} rowAccent={(row) => STATE_LOOK[row.is_active ? 'confirmed' : 'none'].edge}
      emptyTitle={active === 'false' ? 'No inactive salary structures.' : `No salary structures found. ${can(P.salaryStructure.create) ? 'Create one to use on contracts.' : ''}`.trim()}
      actionsWidth={20 + (Number(mayEdit) + Number(mayDelete)) * 32} onRowClick={(row) => setViewing(row.id)}
      rowActions={(mayEdit || mayDelete) ? (row) => (
        <>
          {mayEdit && <RowActionButton label={`Edit ${row.name}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayDelete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      {viewed && (
        <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([SALARY_STRUCTURE_PRIMARY_COLUMN, ...columns], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
          <StructureDetails id={viewed.id} />
        </RecordDetailDialog>
      )}
      <SalaryStructureFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deactivating} confirmLabel="Yes, make inactive" busy={mutations.setActive.isPending}
        message={`"${deactivating?.name ?? ''}" is used by ${deactivating?.contract_count ?? 0} ${deactivating?.contract_count === 1 ? 'contract' : 'contracts'}. They keep using it, and so do their payslips, but it can't be chosen for new contracts. Make it inactive?`}
        onConfirm={() => deactivating && changeActive(deactivating, false)} onOpenChange={(open) => !open && setDeactivating(null)} />
      <ActionDialog open={!!deleting} tone="danger" confirmLabel="Delete" busy={mutations.remove.isPending}
        message={`Are you sure you want to delete ${deleting?.name ?? 'this'}? This cannot be undone. If a contract uses it, make it inactive instead.`}
        onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
