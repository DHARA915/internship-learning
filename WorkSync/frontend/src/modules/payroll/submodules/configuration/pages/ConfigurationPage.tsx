import { useMemo, useState } from 'react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SALARY_COMPONENT_COLUMNS, SALARY_COMPONENT_PRIMARY_COLUMN } from '../constants/salaryComponent.columns';
import { SalaryComponentFormDialog, type SalaryComponentFormTarget } from '../components/SalaryComponentFormDialog';
import type { SalaryComponent, SalaryComponentKind } from '../types/salaryComponent.types';

const TABS: { value: SalaryComponentKind; label: string; noun: string }[] = [
  { value: 'allowance', label: 'Allowances', noun: 'allowance' },
  { value: 'deduction', label: 'Deductions', noun: 'deduction' },
];
const STATUS_CHIPS: QuickFilter[] = [
  { key: 'active', value: 'true', label: 'Active', dot: 'bg-success' },
  { key: 'active', value: 'false', label: 'Archived', dot: 'bg-text-soft' },
];

/**
 * Payroll → Configuration: the allowances (added to pay) and deductions (taken from pay) a salary structure is made of, one tab each.
 * HR executive reads; HR manager and Admin create, edit, archive and delete. An archived one can't be added to new structures; one a structure uses can't be deleted.
 */
export default function ConfigurationPage() {
  const { can } = usePermission();
  const [kind, setKind] = useState<SalaryComponentKind>('allowance');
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
  const tab = TABS.find((entry) => entry.value === kind)!;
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
      title="Payroll Configuration" searchText={searchText} onSearch={setSearchText} searchPlaceholder={`Search ${tab.label.toLowerCase()}`}
      onClearFilters={() => { setActive(undefined); setSearchText(''); }}
      createLabel="Create" onCreate={can(P.salaryComponent.create) ? () => setForm({ mode: 'create', kind }) : undefined}
      tabs={(
        <Tabs value={kind} onValueChange={(next) => { setKind(next as SalaryComponentKind); setViewing(null); }} className="mb-4">
          <TabsList look="box" aria-label="Payroll configuration">
            {TABS.map((entry) => <TabsTrigger key={entry.value} value={entry.value} look="box">{entry.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ active }} onToggle={(_key, value) => setActive((previous) => (previous === value ? undefined : value))} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={SALARY_COMPONENT_PRIMARY_COLUMN} columns={SALARY_COMPONENT_COLUMNS} rowAccent={(row) => STATE_LOOK[row.is_active ? 'confirmed' : 'none'].edge}
      emptyTitle={active === 'false' ? `No archived ${tab.label.toLowerCase()}.` : `No ${tab.label.toLowerCase()} found. ${can(P.salaryComponent.create) ? 'Create one to use in a salary structure.' : ''}`.trim()}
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
