import { useMemo, useState, type ReactNode } from 'react';
import { Archive, ArchiveRestore, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useSalaryComponentMutations, useSalaryComponents } from '@/hooks/queries/payroll/useSalaryComponents';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { SALARY_COMPONENT_COLUMNS, SALARY_COMPONENT_PRIMARY_COLUMN } from '../constants/salaryComponent.columns';
import { SalaryComponentFormDialog, type SalaryComponentFormTarget } from './SalaryComponentFormDialog';
import type { SalaryComponent, SalaryComponentKind } from '../types/salaryComponent.types';

const PLURAL: Record<SalaryComponentKind, string> = { allowance: 'allowances', deduction: 'deductions', employer_contribution: 'employer contributions' };

const STATUS_CHIPS: QuickFilter[] = [
  { key: 'active', value: 'true', label: 'Active', dot: 'bg-success' },
  { key: 'active', value: 'false', label: 'Archived', dot: 'bg-text-soft' },
];

/**
 * Payroll → Configuration → Allowances, Deductions and Employer Contributions tabs: what a salary structure is made of (allowances are added to pay, deductions are taken from it, employer contributions are paid by the company inside the CTC), one tab each.
 * HR executive reads; HR manager and Admin create, edit, archive and delete. An archived one can't be added to new structures; one a structure uses can't be deleted.
 */
export function SalaryComponentsPanel({ kind, tabs }: { kind: SalaryComponentKind; tabs: ReactNode }) {
  const { can } = usePermission();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [active, setActive] = useState<string | undefined>();
  const [form, setForm] = useState<SalaryComponentFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<SalaryComponent | null>(null);
  const mutations = useSalaryComponentMutations();

  const params = useMemo(() => ({ kind, search: search || undefined, active: active as 'true' | 'false' | undefined }), [kind, search, active]);
  const list = useSalaryComponents(params, can(P.salaryComponent.view));
  const rows = list.data ?? [];
  const plural = PLURAL[kind];
  const mayEdit = can(P.salaryComponent.edit);
  const mayDelete = can(P.salaryComponent.delete);

  const fail = (error: Error) => toast.error(error.message);
  const toggleActive = (row: SalaryComponent) => mutations.setActive.mutate({ id: row.id, isActive: !row.is_active },
    { onSuccess: () => toast.success(row.is_active ? 'Archived.' : 'Restored.'), onError: fail });
  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, { onSuccess: () => { toast.success('Deleted.'); setDeleting(null); }, onError: (error) => { fail(error); setDeleting(null); } });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<SalaryComponent>
      live={{ topic: LIVE_TOPICS.payroll, queryKey: queryKeys.payroll.all }} columnsKey={`payroll.salary-components.${kind}`}
      title="Payroll Configuration" searchText={searchText} onSearch={setSearchText} searchPlaceholder={`Search ${plural}`}
      onClearFilters={() => { setActive(undefined); setSearchText(''); }}
      createLabel="Create" onCreate={can(P.salaryComponent.create) ? () => setForm({ mode: 'create', kind }) : undefined}
      tabs={tabs}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ active }} onToggle={(_key, value) => setActive((previous) => (previous === value ? undefined : value))} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={SALARY_COMPONENT_PRIMARY_COLUMN} columns={SALARY_COMPONENT_COLUMNS} rowAccent={(row) => STATE_LOOK[row.is_active ? 'confirmed' : 'none'].edge}
      emptyTitle={active === 'false' ? `No archived ${plural}.` : `No ${plural} found. ${can(P.salaryComponent.create) ? 'Create one to use in a salary structure.' : ''}`.trim()}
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
          facts={factsFromColumns([SALARY_COMPONENT_PRIMARY_COLUMN, ...SALARY_COMPONENT_COLUMNS], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]} />
      )}
      <SalaryComponentFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deleting} tone="danger" confirmLabel="Delete" busy={mutations.remove.isPending}
        message={`Are you sure you want to delete ${deleting?.name ?? 'this'}? This cannot be undone. If a salary structure uses it, archive it instead.`}
        onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
