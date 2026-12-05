import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Copy, Filter as FilterIcon, Paperclip, SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { DataTable, RowActionButton, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { AppliedFilters, FilterDrawer, describeFilters, type FilterSection, type FilterValues } from '@/components/common/FilterDrawer';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { usePreference } from '@/hooks/queries/auth/usePreference';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useDisciplinaryActionTypes, useDisciplinaryActions, useDisciplinaryMutations } from '@/hooks/queries/employee/useDisciplinaryActions';
import { formatDate } from '@/utils/date';
import type { PolicyTabConfig } from '../../constants/policiesDiscipline.tabs';
import type { DisciplinaryAction, DisciplinaryListParams, DisciplinarySortKey } from '../../types/disciplinary.types';
import { AvatarStack } from './AvatarStack';
import { employeeLabel } from './employeeLabel';
import { DisciplinaryDetailDialog } from './DisciplinaryDetailDialog';
import { DisciplinaryFormDialog, type DisciplinaryFormTarget } from './DisciplinaryFormDialog';

const P = PERMISSIONS.disciplinaryAction;
type Row = DisciplinaryAction;
type Layout = { visible?: string[]; order: string[] };

/** Every employee on the action is within the user's scope (the server refuses edit / delete otherwise). */
const whole = (r: Row) => r.employees.length === r.employee_count;
const yesNo = (v: boolean) => (v ? 'Yes' : 'No');
const duration = (r: Row) => (r.unit_in === 'days' ? `${r.days} day${r.days === 1 ? '' : 's'}` : r.unit_in === 'hours' ? `${r.hours} hours` : null);
const attachment = (r: Row) => (r.attachment_url
  ? <a href={r.attachment_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
      className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"><Paperclip className="size-3.5 shrink-0" /><span className="truncate">{r.attachment_name}</span></a>
  : 'No file has been uploaded.');
const asLayout = (saved: unknown): Layout => {
  const s = saved as Partial<Layout> | undefined;
  return s && Array.isArray(s.order) ? { visible: Array.isArray(s.visible) ? s.visible : undefined, order: s.order } : { order: [] };
};

/** Horilla list filter: Disciplinary Action, then Work Information. */
function filterSections(lookups: ReturnType<typeof useEmployeeLookups>['data'], actionTypes: { value: string; label: string }[]): FilterSection[] {
  const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((x) => ({ value: String(x.id), label: x.name }));
  return [
    {
      title: 'Disciplinary Action', defaultOpen: true, fields: [
        { key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'Name or Badge ID' },
        { key: 'employee_id', label: 'Employee', type: 'select', options: opts(lookups?.managers) },
        { key: 'action_type_id', label: 'Action Taken', type: 'select', options: actionTypes },
        { key: 'date_from', toKey: 'date_to', label: 'Date', type: 'dateRange' },
      ],
    },
    {
      title: 'Work Information', fields: [
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: (d) => opts(lookups?.jobPositions.filter((j) => !d.department_id || String(j.department_id) === d.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select', options: (d) => opts(lookups?.jobRoles.filter((r) => !d.job_position_id || String(r.job_position_id) === d.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: opts(lookups?.managers) },
      ],
    },
  ];
}

/**
 * Disciplinary Actions tab (Horilla): search, Filter (with chips), Create; "Select (N)" with bulk delete; the column
 * chooser; Duplicate / Edit / Delete per row; a row opens "Details" with ‹ › between rows. Everyone sees only the
 * actions (and the employees on them) their permission scope reaches. Built here from the shared table pieces, so the
 * shared settings list stays as it is.
 */
export function DisciplinaryActionsTab({ tab }: { tab: PolicyTabConfig }) {
  const { can } = usePermission();
  const allowed = { create: can(P.create), edit: can(P.edit), delete: can(P.delete) };
  const canEdit = (r: Row) => allowed.edit && whole(r);
  const canDelete = (r: Row) => allowed.delete && whole(r);
  const { data: lookups } = useEmployeeLookups();

  // List: search, filters, sort.
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [filters, setFilters] = useState<FilterValues>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState<{ key: DisciplinarySortKey; order: SortOrder }>({ key: 'created', order: 'desc' });
  const params: DisciplinaryListParams = { ...filters, search: search || undefined, sort: sort.key, order: sort.order };
  const list = useDisciplinaryActions(params);
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const { remove, removeEmployee } = useDisciplinaryMutations();
  // A click on a new column sorts it ascending, a second click flips it.
  const toggleSort = (key: string) => setSort((s) => (s.key === key ? { key: s.key, order: s.order === 'asc' ? 'desc' : 'asc' } : { key: key as DisciplinarySortKey, order: 'asc' }));

  const { data: types } = useDisciplinaryActionTypes();
  const sections = useMemo(() => filterSections(lookups, (types ?? []).map((t) => ({ value: String(t.id), label: t.name }))), [lookups, types]);
  const chips = describeFilters(sections, filters);

  // Dialogs.
  const [form, setForm] = useState<DisciplinaryFormTarget>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const shown = viewing ? (rows.find((r) => r.id === viewing.id) ?? viewing) : null;
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [removing, setRemoving] = useState<{ row: Row; employeeId: number; name: string } | null>(null);

  // Selection: only actions the user may delete.
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const deletable = rows.filter(canDelete).map((r) => r.id);
  const picked = deletable.filter((id) => selected.has(id));
  const toggle = (id: number) => {
    if (deletable.includes(id)) setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };
  const toggleAll = () => setSelected(picked.length === deletable.length ? new Set() : new Set(deletable));

  // Columns: Employee is fixed; the others can be hidden or reordered (saved per user).
  const employeesCell = (r: Row) => (
    <AvatarStack people={r.employees} onRemove={canEdit(r) && r.employees.length > 1 ? (p) => setRemoving({ row: r, employeeId: p.id, name: p.name }) : undefined} />
  );
  const primaryColumn: DataTableColumn<Row> = { key: 'employees', header: 'Employee', width: 220, cell: employeesCell, text: (r) => r.employees.map((e) => e.name).join(', ') };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    { key: 'action_name', header: 'Action Taken', sortKey: 'action', width: 160 },
    { key: 'block_login', header: 'Login Block', width: 110, text: (r) => yesNo(r.block_login) },
    { key: 'start_date', header: 'Action Date', sortKey: 'start_date', width: 140, text: (r) => formatDate(r.start_date) },
    { key: 'attachment', header: 'Attachments', width: 180, cell: attachment, text: (r) => r.attachment_name ?? 'No file has been uploaded.' },
    { key: 'description', header: 'Description', width: 200, text: (r) => r.description },
  ], []);
  const [savedLayout, setSavedLayout] = usePreference<Layout>(PREFERENCE_KEYS.disciplinaryColumns);
  const layout = asLayout(savedLayout);
  const saveLayout = (change: (l: Layout) => Layout) => setSavedLayout((prev) => change(asLayout(prev)));
  const ordered = useMemo(() => orderColumns(allColumns, layout.order), [allColumns, layout.order]);
  const visibleKeys = layout.visible ?? ordered.map((c) => c.key);
  const chooser = (
    <ColumnChooser columns={ordered} visible={visibleKeys} locked={primaryColumn}
      onChange={(visible) => saveLayout((l) => ({ ...l, visible }))} onReorder={(order) => saveLayout((l) => ({ ...l, order }))}
      onReset={() => saveLayout(() => ({ order: [] }))} />
  );

  const actions = (r: Row) => (
    <>
      {allowed.create && <RowActionButton label={`Duplicate ${r.action_name}`} onClick={() => setForm({ mode: 'duplicate', row: r })}><Copy /></RowActionButton>}
      {canEdit(r) && <RowActionButton label={`Edit ${r.action_name}`} onClick={() => setForm({ mode: 'edit', row: r })}><SquarePen /></RowActionButton>}
      {canDelete(r) && <RowActionButton tone="danger" label={`Delete ${r.action_name}`} onClick={() => setConfirm({ ids: [r.id], label: 'this disciplinary action' })}><Trash2 /></RowActionButton>}
    </>
  );
  const actionCount = (allowed.create ? 1 : 0) + (allowed.edit ? 1 : 0) + (allowed.delete ? 1 : 0);

  const runDelete = () => confirm && remove.mutateAsync(confirm.ids)
    .then((n) => {
      toast.success(n === 1 ? 'Disciplinary action deleted.' : `${n} disciplinary actions deleted.`);
      setSelected(new Set());
      if (viewing && confirm.ids.includes(viewing.id)) setViewing(null);
    })
    .catch((e: Error) => toast.error(e.message))
    .finally(() => setConfirm(null));
  const runRemoveEmployee = () => removing && removeEmployee.mutateAsync({ id: removing.row.id, employeeId: removing.employeeId })
    .then(() => toast.success('Employee removed from the action.'))
    .catch((e: Error) => toast.error(e.message))
    .finally(() => setRemoving(null));

  const detailFields = (r: Row): [string, ReactNode][] => [
    ['Employees', <span className="flex flex-col">{r.employees.map((e) => <span key={e.id}>{employeeLabel(e)}</span>)}</span>],
    ['Login Block', yesNo(r.block_login)],
    ['Action Date', formatDate(r.start_date)],
    ['Attachments', attachment(r)],
    ...(duration(r) ? [['Duration', duration(r)] as [string, string]] : []),
    ['Description', r.description],
  ];

  return (
    <section aria-label={tab.title} className="overflow-hidden rounded-md border border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
        <h2 className="text-[15px] font-semibold">{tab.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          <Button variant="outline" onClick={() => setFilterOpen(true)}><FilterIcon className="size-4" /> Filter</Button>
          {allowed.create && <Button onClick={() => setForm({ mode: 'create' })}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <div className="p-2 sm:px-2.5">
        <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">Record and track disciplinary incidents for employees.</p>
        {allowed.delete && deletable.length > 0 && (
          <SelectionBar className="mx-1 mb-3" total={deletable.length} selected={picked.length} onSelectAll={toggleAll} onClear={() => setSelected(new Set())}>
            <Button variant="destructive" size="sm" className="h-[34px] px-4"
              onClick={() => setConfirm({ ids: picked, label: picked.length === 1 ? 'the selected disciplinary action' : `these ${picked.length} disciplinary actions` })}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </SelectionBar>
        )}
        <AppliedFilters items={chips} onRemove={(key) => setFilters(({ [key]: _, ...rest }) => rest)} onClearAll={() => setFilters({})} />
        {list.error
          ? <EmptyState title={list.error.message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
          : (
            <DataTable<Row>
              rows={rows} loading={list.isLoading}
              empty={<EmptyState title={search || chips.length ? 'No disciplinary actions match' : 'No records available at the moment'} />}
              primaryColumn={primaryColumn} columns={ordered.filter((c) => visibleKeys.includes(c.key))}
              actionsHeader={chooser} sort={sort} onSort={toggleSort}
              selection={allowed.delete ? { selected, onToggle: toggle, onTogglePage: toggleAll, label: (r) => r.action_name } : undefined}
              rowActions={actions} actionsWidth={36 * actionCount + 80}
              onRowClick={setViewing} maxHeight="calc(100dvh - 330px)" />
          )}
      </div>

      <DisciplinaryDetailDialog row={shown} rows={rows} fields={detailFields} onNavigate={setViewing} onClose={() => setViewing(null)}
        onDuplicate={allowed.create ? (r) => { setViewing(null); setForm({ mode: 'duplicate', row: r }); } : undefined}
        onEdit={shown && canEdit(shown) ? (r) => { setViewing(null); setForm({ mode: 'edit', row: r }); } : undefined}
        onDelete={shown && canDelete(shown) ? (r) => setConfirm({ ids: [r.id], label: 'this disciplinary action' }) : undefined} />
      <DisciplinaryFormDialog target={form} onClose={() => setForm(null)} />
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Disciplinary Actions" sections={sections} values={filters}
        onApply={(v) => { setFilters(v); setFilterOpen(false); }} />
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={remove.isPending}
        message={confirm ? `Are you sure you want to delete ${confirm.label}?` : ''} onConfirm={() => void runDelete()} />
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} busy={removeEmployee.isPending}
        message={removing ? `Are you sure want to remove ${removing.name} from this action?` : ''} onConfirm={() => void runRemoveEmployee()} />
    </section>
  );
}
