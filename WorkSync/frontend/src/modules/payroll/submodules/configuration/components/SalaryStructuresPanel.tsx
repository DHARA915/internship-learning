import { useMemo, useState, type ReactNode } from 'react';
import { Archive, ArchiveRestore, SquarePen, Trash2 } from 'lucide-react';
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
import { SALARY_STRUCTURE_COLUMNS, SALARY_STRUCTURE_PRIMARY_COLUMN } from '../constants/salaryStructure.columns';
import { SalaryStructureFormDialog, type SalaryStructureFormTarget } from './SalaryStructureFormDialog';
import { StructurePreview } from './StructurePreview';
import type { SalaryStructure } from '../types/salaryStructure.types';

const STATUS_CHIPS: QuickFilter[] = [
  { key: 'active', value: 'true', label: 'Active', dot: 'bg-success' },
  { key: 'active', value: 'false', label: 'Archived', dot: 'bg-text-soft' },
];

/** The details window's body: every component of the structure, worked out on the sample basic pay (loaded when the window opens). */
function StructureDetails({ id }: { id: number }) {
  const detail = useSalaryStructure(id);
  if (!detail.data) return <p className="text-sm text-text-soft">Loading the components…</p>;
  const { lines, totals, basic, used_in: usedIn } = detail.data;
  return (
    <div className="grid gap-3">
      {usedIn.length > 0 && <p className="text-sm text-text-soft">Used in {usedIn.map((use) => `${use.count} ${use.label}`).join(' and ')}.</p>}
      <StructurePreview basic={basic} totals={totals}
        lines={lines.map((line) => ({ key: line.component_id, name: line.name, kind: line.kind, calcType: line.calc_type, value: line.effective_value, amount: line.amount, archived: !line.component_active }))} />
    </div>
  );
}

/**
 * Payroll → Configuration → Salary Structures tab: the bundles of allowances and deductions a contract uses. HR executive reads; HR manager and Admin create, edit,
 * archive and delete. An archived structure can't be picked for new contracts; one a contract uses can't be deleted.
 */
export function SalaryStructuresPanel({ tabs }: { tabs: ReactNode }) {
  const { can } = usePermission();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [active, setActive] = useState<string | undefined>();
  const [form, setForm] = useState<SalaryStructureFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<SalaryStructure | null>(null);
  const mutations = useSalaryStructureMutations();

  const params = useMemo(() => ({ search: search || undefined, active: active as 'true' | 'false' | undefined }), [search, active]);
  const list = useSalaryStructures(params, can(P.salaryStructure.view));
  const rows = list.data ?? [];
  const mayEdit = can(P.salaryStructure.edit);
  const mayDelete = can(P.salaryStructure.delete);

  const fail = (error: Error) => toast.error(error.message);
  const toggleActive = (row: SalaryStructure) => mutations.setActive.mutate({ id: row.id, isActive: !row.is_active },
    { onSuccess: () => toast.success(row.is_active ? 'Archived.' : 'Restored.'), onError: fail });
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
      primaryColumn={SALARY_STRUCTURE_PRIMARY_COLUMN} columns={SALARY_STRUCTURE_COLUMNS} rowAccent={(row) => STATE_LOOK[row.is_active ? 'confirmed' : 'none'].edge}
      emptyTitle={active === 'false' ? 'No archived salary structures.' : `No salary structures found. ${can(P.salaryStructure.create) ? 'Create one to use on contracts.' : ''}`.trim()}
      actionsWidth={20 + (Number(mayEdit) * 2 + Number(mayDelete)) * 32} onRowClick={(row) => setViewing(row.id)}
      rowActions={(mayEdit || mayDelete) ? (row) => (
        <>
          {mayEdit && <RowActionButton label={`Edit ${row.name}`} onClick={() => setForm({ mode: 'edit', row })}><SquarePen /></RowActionButton>}
          {mayEdit && (
            <RowActionButton label={`${row.is_active ? 'Archive' : 'Restore'} ${row.name}`} disabled={mutations.setActive.isPending} onClick={() => toggleActive(row)}>
              {row.is_active ? <Archive /> : <ArchiveRestore />}
            </RowActionButton>
          )}
          {mayDelete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => setDeleting(row)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      {viewed && (
        <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([SALARY_STRUCTURE_PRIMARY_COLUMN, ...SALARY_STRUCTURE_COLUMNS], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]}>
          <StructureDetails id={viewed.id} />
        </RecordDetailDialog>
      )}
      <SalaryStructureFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deleting} tone="danger" confirmLabel="Delete" busy={mutations.remove.isPending}
        message={`Are you sure you want to delete ${deleting?.name ?? 'this'}? This cannot be undone. If a contract uses it, archive it instead.`}
        onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
