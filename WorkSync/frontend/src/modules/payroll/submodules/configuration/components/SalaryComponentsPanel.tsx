import { useMemo, useState, type ReactNode } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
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
import { statusToggleColumn } from '@/components/common/statusToggleColumn';
import { salaryComponentService } from '../services/salaryComponent.service';
import { SALARY_COMPONENT_COLUMNS, SALARY_COMPONENT_PRIMARY_COLUMN } from '../constants/salaryComponent.columns';
import { SalaryComponentFormDialog, type SalaryComponentFormTarget } from './SalaryComponentFormDialog';
import type { SalaryComponent, SalaryComponentKind } from '../types/salaryComponent.types';
import { useListValue } from '@/hooks/store/useListValue';

const PLURAL: Record<SalaryComponentKind, string> = { allowance: 'allowances', deduction: 'deductions' };

const STATUS_CHIPS: QuickFilter[] = [
  { key: 'active', value: 'true', label: 'Active', dot: 'bg-success' },
  { key: 'active', value: 'false', label: 'Inactive', dot: 'bg-text-soft' },
];

/**
 * Payroll → Configuration → Allowances and Deductions tabs: what a salary structure is made of (allowances are added to pay, deductions are taken from it), one tab each.
 * HR executive reads; HR manager and Admin create, edit, switch Active / Inactive and delete. An inactive one can't be added to new structures but the structures that have it keep it; one a structure uses can't be deleted.
 */
export function SalaryComponentsPanel({ kind, tabs }: { kind: SalaryComponentKind; tabs: ReactNode }) {
  const { can } = usePermission();
  const listKey = `payroll.configuration.${kind}`;
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText, 300);
  const [active, setActive] = useListValue<string | undefined>(listKey, 'active', undefined);
  const [form, setForm] = useState<SalaryComponentFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<SalaryComponent | null>(null);
  const [deactivating, setDeactivating] = useState<{ row: SalaryComponent; usedBy: string } | null>(null);
  const mutations = useSalaryComponentMutations();

  const params = useMemo(() => ({ kind, search: search || undefined, active: active as 'true' | 'false' | undefined }), [kind, search, active]);
  const list = useSalaryComponents(params, can(P.salaryComponent.view));
  const rows = list.data ?? [];
  const plural = PLURAL[kind];
  const mayEdit = can(P.salaryComponent.edit);
  const mayDelete = can(P.salaryComponent.delete);

  const fail = (error: Error) => toast.error(error.message);
  const changeActive = (row: SalaryComponent, isActive: boolean) => mutations.setActive.mutate({ id: row.id, isActive },
    { onSuccess: () => { toast.success(isActive ? 'Made active.' : 'Made inactive.'); setDeactivating(null); }, onError: (error) => { fail(error); setDeactivating(null); } });
  /** Making a component that salary structures use inactive asks first (what keeps using it, what changes); one nobody uses, or making one active again, goes straight through. */
  const requestChange = async (row: SalaryComponent, isActive: boolean) => {
    if (isActive) return changeActive(row, true);
    try {
      const usedIn = (await salaryComponentService.get(row.id)).used_in;
      if (usedIn.length) setDeactivating({ row, usedBy: usedIn.map((use) => `${use.count} ${use.label}`).join(' and ') });
      else changeActive(row, false);
    } catch (error) { fail(error as Error); }
  };
  const columns = useMemo(() => SALARY_COMPONENT_COLUMNS.map((column) => (column.key === 'is_active'
    ? statusToggleColumn<SalaryComponent>({ canEdit: mayEdit, busy: mutations.setActive.isPending, nameOf: (row) => row.name, onChange: (row, isActive) => void requestChange(row, isActive) })
    : column)), [mayEdit, mutations.setActive.isPending]); // eslint-disable-line react-hooks/exhaustive-deps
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
      primaryColumn={SALARY_COMPONENT_PRIMARY_COLUMN} columns={columns} rowAccent={(row) => STATE_LOOK[row.is_active ? 'confirmed' : 'none'].edge}
      emptyTitle={active === 'false' ? `No inactive ${plural}.` : `No ${plural} found. ${can(P.salaryComponent.create) ? 'Create one to use in a salary structure.' : ''}`.trim()}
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
          facts={factsFromColumns([SALARY_COMPONENT_PRIMARY_COLUMN, ...columns], viewed)}
          actions={[
            mayEdit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            mayDelete && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]} />
      )}
      <SalaryComponentFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deactivating} confirmLabel="Yes, make inactive" busy={mutations.setActive.isPending}
        message={`"${deactivating?.row.name ?? ''}" is used by ${deactivating?.usedBy ?? ''}. They keep using it, and so do their payslips, but it can't be added to new salary structures. Make it inactive?`}
        onConfirm={() => deactivating && changeActive(deactivating.row, false)} onOpenChange={(open) => !open && setDeactivating(null)} />
      <ActionDialog open={!!deleting} tone="danger" confirmLabel="Delete" busy={mutations.remove.isPending}
        message={`Are you sure you want to delete ${deleting?.name ?? 'this'}? This cannot be undone. If a salary structure uses it, make it inactive instead.`}
        onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
