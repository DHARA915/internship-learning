import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Copy, Filter as FilterIcon, Paperclip, SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DataTable, RowActionButton, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { ColumnChooser } from '@/components/common/ColumnChooser';
import { AppliedFilters, FilterDrawer, describeFilters, type FilterSection, type FilterValues } from '@/components/common/FilterDrawer';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useColumnLayout } from '@/hooks/common/useColumnLayout';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useDisciplinaryActionTypes, useDisciplinaryActions, useDisciplinaryMutations } from '@/hooks/queries/employee/useDisciplinaryActions';
import { formatDate } from '@/utils/date';
import type { PolicyTabConfig } from '../../constants/policiesDiscipline.tabs';
import type { DisciplinaryAction, DisciplinaryListParams, DisciplinarySortKey } from '../../types/disciplinary.types';
import { AvatarStack, employeeLabel } from '@/components/common/EmployeesField';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { DisciplinaryFormDialog, type DisciplinaryFormTarget } from './DisciplinaryFormDialog';
import { inDepartment } from '@/utils/people';

const disciplinaryActionPermissions = PERMISSIONS.disciplinaryAction;
type Row = DisciplinaryAction;

/** Every employee on the action is within the user's scope (the server refuses edit / delete otherwise). */
const whole = (disciplinaryAction: Row) => disciplinaryAction.employees.length === disciplinaryAction.employee_count;
const yesNo = (enabled: boolean) => (enabled ? 'Yes' : 'No');
const duration = (disciplinaryAction: Row) => (disciplinaryAction.unit_in === 'days' ? `${disciplinaryAction.days} day${disciplinaryAction.days === 1 ? '' : 's'}` : disciplinaryAction.unit_in === 'hours' ? `${disciplinaryAction.hours} hours` : null);
const attachment = (disciplinaryAction: Row) => (disciplinaryAction.attachment_url
  ? <a href={disciplinaryAction.attachment_url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}
      className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"><Paperclip className="size-3.5 shrink-0" /><span className="truncate">{disciplinaryAction.attachment_name}</span></a>
  : 'No file has been uploaded.');

/** Horilla list filter: Disciplinary Action, then Work Information. */
function filterSections(lookups: ReturnType<typeof useScopedLookups>['data'], actionTypes: { value: string; label: string }[]): FilterSection[] {
  const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));
  return [
    {
      title: 'Disciplinary Action', defaultOpen: true, fields: [
        { key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'Name or Badge ID' },
        { key: 'employee_id', label: 'Employee', type: 'select', options: opts(lookups?.employees) },
        { key: 'action_type_id', label: 'Action Taken', type: 'select', options: actionTypes },
        { key: 'date_from', toKey: 'date_to', label: 'Date', type: 'dateRange' },
      ],
    },
    {
      title: 'Work Information', fields: [
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: (filterValues) => opts(lookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select', options: (filterValues) => opts(lookups?.jobRoles.filter((jobRole) => !filterValues.job_position_id || String(jobRole.job_position_id) === filterValues.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: (filterValues) => opts(inDepartment(lookups?.managers, filterValues.department_id)) },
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
  const allowed = { create: can(disciplinaryActionPermissions.create), edit: can(disciplinaryActionPermissions.edit), delete: can(disciplinaryActionPermissions.delete) };
  const canEdit = (disciplinaryAction: Row) => allowed.edit && whole(disciplinaryAction);
  const canDelete = (disciplinaryAction: Row) => allowed.delete && whole(disciplinaryAction);
  const { data: lookups } = useScopedLookups(disciplinaryActionPermissions.view);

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
  const toggleSort = (key: string) => setSort((previousSort) => (previousSort.key === key ? { key: previousSort.key, order: previousSort.order === 'asc' ? 'desc' : 'asc' } : { key: key as DisciplinarySortKey, order: 'asc' }));

  const { data: types } = useDisciplinaryActionTypes();
  const sections = useMemo(() => filterSections(lookups, (types ?? []).map((disciplinaryKind) => ({ value: String(disciplinaryKind.id), label: disciplinaryKind.name }))), [lookups, types]);
  const chips = describeFilters(sections, filters);

  // Dialogs.
  const [form, setForm] = useState<DisciplinaryFormTarget>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const shown = viewing ? (rows.find((row) => row.id === viewing.id) ?? viewing) : null;
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [removing, setRemoving] = useState<{ row: Row; employeeId: number; name: string } | null>(null);

  // Selection: only actions the user may delete.
  const sel = useRowSelection(rows, canDelete);

  // Columns: Employee is fixed; the others can be hidden or reordered (saved per user).
  const employeesCell = (disciplinaryAction: Row) => (
    <AvatarStack people={disciplinaryAction.employees} onRemove={canEdit(disciplinaryAction) && disciplinaryAction.employees.length > 1 ? (stackPerson) => setRemoving({ row: disciplinaryAction, employeeId: stackPerson.id, name: stackPerson.name }) : undefined} />
  );
  const primaryColumn: DataTableColumn<Row> = { key: 'employees', header: 'Employee', width: 220, cell: employeesCell, text: (disciplinaryAction) => disciplinaryAction.employees.map((employee) => employee.name).join(', ') };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    { key: 'action_name', header: 'Action Taken', sortKey: 'action', width: 160 },
    { key: 'block_login', header: 'Login Block', width: 110, text: (disciplinaryAction) => yesNo(disciplinaryAction.block_login) },
    { key: 'start_date', header: 'Action Date', sortKey: 'start_date', width: 140, text: (disciplinaryAction) => formatDate(disciplinaryAction.start_date) },
    { key: 'attachment', header: 'Attachments', width: 180, cell: attachment, text: (disciplinaryAction) => disciplinaryAction.attachment_name ?? 'No file has been uploaded.' },
    { key: 'description', header: 'Description', width: 200, text: (disciplinaryAction) => disciplinaryAction.description },
  ], []);
  const layout = useColumnLayout(allColumns, PREFERENCE_KEYS.disciplinaryColumns);

  const actions = (disciplinaryAction: Row) => (
    <>
      {allowed.create && <RowActionButton label={`Duplicate ${disciplinaryAction.action_name}`} onClick={() => setForm({ mode: 'duplicate', row: disciplinaryAction })}><Copy /></RowActionButton>}
      {canEdit(disciplinaryAction) && <RowActionButton label={`Edit ${disciplinaryAction.action_name}`} onClick={() => setForm({ mode: 'edit', row: disciplinaryAction })}><SquarePen /></RowActionButton>}
      {canDelete(disciplinaryAction) && <RowActionButton tone="danger" label={`Delete ${disciplinaryAction.action_name}`} onClick={() => setConfirm({ ids: [disciplinaryAction.id], label: 'this disciplinary action' })}><Trash2 /></RowActionButton>}
    </>
  );
  const actionCount = (allowed.create ? 1 : 0) + (allowed.edit ? 1 : 0) + (allowed.delete ? 1 : 0);

  const runDelete = () => confirm && remove.mutateAsync(confirm.ids)
    .then((result) => {
      toast.success(result === 1 ? 'Disciplinary action deleted.' : `${result} disciplinary actions deleted.`);
      sel.clear();
      if (viewing && confirm.ids.includes(viewing.id)) setViewing(null);
    })
    .catch((error: Error) => toast.error(error.message))
    .finally(() => setConfirm(null));
  const runRemoveEmployee = () => removing && removeEmployee.mutateAsync({ id: removing.row.id, employeeId: removing.employeeId })
    .then(() => toast.success('Employee removed from the action.'))
    .catch((error: Error) => toast.error(error.message))
    .finally(() => setRemoving(null));

  const detailFields = (disciplinaryAction: Row): [string, ReactNode][] => [
    ['Employees', <span className="flex flex-col">{disciplinaryAction.employees.map((employee) => <span key={employee.id}>{employeeLabel(employee)}</span>)}</span>],
    ['Login Block', yesNo(disciplinaryAction.block_login)],
    ['Action Date', formatDate(disciplinaryAction.start_date)],
    ['Attachments', attachment(disciplinaryAction)],
    ...(duration(disciplinaryAction) ? [['Duration', duration(disciplinaryAction)] as [string, string]] : []),
    ['Description', disciplinaryAction.description],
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
        {allowed.delete && sel.ids.length > 0 && (
          <SelectionBar className="mx-1 mb-3" total={sel.ids.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear}>
            <Button variant="destructive" size="sm" className="h-[34px] px-4"
              onClick={() => setConfirm({ ids: sel.picked, label: sel.picked.length === 1 ? 'the selected disciplinary action' : `these ${sel.picked.length} disciplinary actions` })}>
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
              primaryColumn={primaryColumn} columns={layout.columns}
              actionsHeader={<ColumnChooser {...layout.chooser} locked={primaryColumn} />} sort={sort} onSort={toggleSort}
              selection={allowed.delete ? { selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (disciplinaryAction) => disciplinaryAction.action_name } : undefined}
              rowActions={actions} actionsWidth={36 * actionCount + 80}
              onRowClick={setViewing} maxHeight="calc(100dvh - 330px)" />
          )}
      </div>

      {shown && (
        <RecordDetailDialog title="Details" size="lg" layout="inlineFixed" actionsLayout="row" onClose={() => setViewing(null)}
          nav={detailNav(rows, shown, (id) => setViewing(rows.find((row) => row.id === id) ?? null))}
          heading={{ title: shown.action_name }} facts={detailFields(shown).map(([label, value]) => ({ label, value }))}
          actions={!allowed.create && !canEdit(shown) && !canDelete(shown) ? undefined : [
            allowed.create && { label: 'Duplicate', icon: <Copy className="size-3.5" />, variant: 'secondary', onClick: () => { setViewing(null); setForm({ mode: 'duplicate', row: shown }); } },
            canEdit(shown) && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: shown }); } },
            canDelete(shown) && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => setConfirm({ ids: [shown.id], label: 'this disciplinary action' }) },
          ]} />
      )}
      <DisciplinaryFormDialog target={form} onClose={() => setForm(null)} />
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Disciplinary Actions" sections={sections} values={filters}
        onApply={(filterValues) => { setFilters(filterValues); setFilterOpen(false); }} />
      <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={remove.isPending}
        message={confirm ? `Are you sure you want to delete ${confirm.label}? This cannot be undone.` : ''} confirmLabel="Delete" onConfirm={() => void runDelete()} />
      <ActionDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)} busy={removeEmployee.isPending}
        message={removing ? `Are you sure you want to remove ${removing.name} from this action?` : ''} confirmLabel="Remove" onConfirm={() => void runRemoveEmployee()} />
    </section>
  );
}
