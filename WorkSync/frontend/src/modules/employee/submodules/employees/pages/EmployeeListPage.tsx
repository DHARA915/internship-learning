import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, Download, Eye, LayoutGrid, List, Settings, SquarePen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useListValue } from '@/hooks/store/useListValue';
import { useFirstPageOnChange, useOnListChange } from '@/hooks/common/useListFilters';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { useDebounce } from '@/hooks/common/useDebounce';
import { fetchEmployeeIds, useScopedLookups, useEmployeeMutations, useEmployees, useEmployeeUsage } from '@/hooks/queries/employee/useEmployees';
import { paths } from '@/routes/paths';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/common/Pagination';
import { SelectionBar } from '@/components/common/SelectionBar';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { DEFAULT_EMPLOYEE_COLUMNS, DEFAULT_EMPLOYEE_SORT, EMPLOYEE_COLUMNS, EMPLOYEE_LIST_KEY, EMPLOYEE_PRIMARY_COLUMN } from '../constants/columns';
import { employeeFilterSections } from '../constants/filters';
import { employeeService } from '../services/employee.service';
import { EmployeeCardGrid } from '../components/EmployeeCardGrid';
import type { EmployeeFilters, EmployeeListRow, EmployeeRowHandlers, EmployeeSortKey } from '../types/employee.types';
import { STATE_LOOK } from '@/components/common/stateColors';

type Confirm = { kind: 'delete' | 'archive' | 'unarchive'; ids: number[]; name?: string } | null;
type Saved = { filters: EmployeeFilters; search: string };
type EmployeeViewMode = 'list' | 'card';

export default function EmployeeListPage() {
  const navigate = useNavigate();
  // Search, filters, page, sort, view, selection and columns are kept in the Redux `lists` slice (see useListValue), so they are still there after a profile is opened and closed.
  const [searchText, setSearchText] = useListValue<string>(EMPLOYEE_LIST_KEY, 'search', '');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useListValue<EmployeeFilters>(EMPLOYEE_LIST_KEY, 'filters', {});
  const [page, setPage] = useListValue<number>(EMPLOYEE_LIST_KEY, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(EMPLOYEE_LIST_KEY, 'perPage', DEFAULT_PAGE_SIZE);
  const [sort, setSort] = useListValue<EmployeeSortKey>(EMPLOYEE_LIST_KEY, 'sort', DEFAULT_EMPLOYEE_SORT);
  const [order, setOrder] = useListValue<'asc' | 'desc'>(EMPLOYEE_LIST_KEY, 'order', 'asc');
  const [viewMode, setViewMode] = useListValue<EmployeeViewMode>(EMPLOYEE_LIST_KEY, 'viewMode', 'list');
  const [selectedIds, setSelectedIds] = useListValue<number[]>(EMPLOYEE_LIST_KEY, 'selected', []);
  const [visibleColumns, setVisibleColumns] = useListValue<string[]>(EMPLOYEE_LIST_KEY, 'visibleColumns', DEFAULT_EMPLOYEE_COLUMNS);
  const [columnOrder, setColumnOrder] = useListValue<string[]>(EMPLOYEE_LIST_KEY, 'columnOrder', []);
  useFirstPageOnChange(setPage, JSON.stringify([filters, search, perPage]));
  useOnListChange(JSON.stringify([filters, search]), () => setSelectedIds([])); // a new search or filter starts a new selection
  const toggleSort = (key: EmployeeSortKey) => { setOrder(sort === key && order === 'asc' ? 'desc' : 'asc'); setSort(key); };

  useEffect(() => {
    // Saved filter ("Save" button) is applied when the page opens with no filters set.
    const saved = storage.get<Saved | null>(STORAGE_KEYS.employeeSavedFilter, null);
    if (saved && !searchText && Object.keys(filters).length === 0) {
      setFilters(saved.filters);
      if (saved.search) setSearchText(saved.search);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = useMemo(() => ({ page, per_page: perPage, sort, order, search: search || undefined, ...filters }),
    [page, perPage, sort, order, search, filters]);
  const list = useEmployees(params);
  const { data: lookups } = useScopedLookups(P.employee.view);
  const mutations = useEmployeeMutations();
  const [filterOpen, setFilterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const usage = useEmployeeUsage(confirm?.kind === 'delete' ? confirm.ids : []);

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const orderedColumns = useMemo(() => orderColumns(EMPLOYEE_COLUMNS, columnOrder), [columnOrder]);
  const columns = orderedColumns.filter((orderedColumn) => visibleColumns.includes(orderedColumn.key));

  // Filter drawer + chips share one config; 'search' is the Name or Badge ID field.
  const sections = useMemo(() => employeeFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, search: searchText || undefined }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const applyFilters = (currentFilterValues: FilterValues) => {
    const { search: name = '', ...rest } = currentFilterValues;
    setFilters(rest as EmployeeFilters);
    setSearchText(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => (key === 'search' ? setSearchText('') : setFilters((previous) => Object.fromEntries(Object.entries(previous).filter(([filterKey]) => filterKey !== key)) as EmployeeFilters));
  const clearAll = () => { applyFilters({}); storage.remove(STORAGE_KEYS.employeeSavedFilter); };
  const saveFilter = () => {
    storage.set(STORAGE_KEYS.employeeSavedFilter, { filters, search: searchText } satisfies Saved);
    toast.success('Filter saved. It will be applied next time you open Employees.');
  };
  const status = filters.is_active;
  const setStatus = (value: 'true' | 'false') => {
    const next = { ...filters };
    if (next.is_active === value) delete next.is_active; else next.is_active = value;
    setFilters(next);
  };

  const { can } = usePermission();
  const canEdit = can(P.employee.edit);
  const canArchive = can(P.employee.archive);
  const canDelete = can(P.employee.delete);
  const canExport = can(P.employee.export);
  const selectable = canExport || canArchive || canDelete;
  const handlers: EmployeeRowHandlers = useMemo(() => ({
    onOpen: (employeeListItem) => navigate(paths.employee.view(employeeListItem.id)),
    onEdit: canEdit ? (employeeListItem) => navigate(paths.employee.edit(employeeListItem.id)) : undefined,
    onExport: canExport ? (employeeListItem) => employeeService.exportCsv({}, [employeeListItem.id]) : undefined,
    onToggleActive: canArchive ? (employeeListItem) => setConfirm({ kind: employeeListItem.is_active ? 'archive' : 'unarchive', ids: [employeeListItem.id], name: employeeListItem.full_name }) : undefined,
    onDelete: canDelete ? (employeeListItem) => setConfirm({ kind: 'delete', ids: [employeeListItem.id], name: employeeListItem.full_name }) : undefined,
  }), [navigate, canEdit, canExport, canArchive, canDelete]);
  const onToggle = useCallback((id: number) => setSelectedIds((previous) => (previous.includes(id) ? previous.filter((selectedId) => selectedId !== id) : [...previous, id])), [setSelectedIds]);
  const onTogglePage = () => {
    const ids = rows.map((row) => row.id);
    const all = ids.every((id) => selected.has(id));
    setSelectedIds(all ? selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...selectedIds, ...ids])]);
  };
  const selectAll = async () => {
    try { setSelectedIds(await fetchEmployeeIds({ ...params, page: undefined, per_page: undefined })); }
    catch (error) { toast.error((error as Error).message); }
  };

  // Which icons a row has comes from the server (`can`): nobody changes their own record, and the HR Manager's only the Super Admin.
  const rowActions = (employeeListItem: EmployeeListRow) => (
    <>
      {handlers.onExport && <RowActionButton label={`Export ${employeeListItem.full_name}`} onClick={() => handlers.onExport?.(employeeListItem)}><Download /></RowActionButton>}
      <RowActionButton label={`View ${employeeListItem.full_name}`} onClick={() => handlers.onOpen(employeeListItem)}><Eye /></RowActionButton>
      {handlers.onToggleActive && (!employeeListItem.can.archive ? <RowActionSpacer /> : (
        <RowActionButton tone="danger" label={`${employeeListItem.is_active ? 'Archive' : 'Un-archive'} ${employeeListItem.full_name}`} onClick={() => handlers.onToggleActive?.(employeeListItem)}>
          {employeeListItem.is_active ? <Archive /> : <ArchiveRestore />}
        </RowActionButton>
      ))}
      {handlers.onEdit && (employeeListItem.can.edit ? <RowActionButton label={`Edit ${employeeListItem.full_name}`} onClick={() => handlers.onEdit?.(employeeListItem)}><SquarePen /></RowActionButton> : <RowActionSpacer />)}
      {handlers.onDelete && (employeeListItem.can.delete ? <RowActionButton tone="danger" label={`Delete ${employeeListItem.full_name}`} onClick={() => handlers.onDelete?.(employeeListItem)}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
    </>
  );

  const runConfirm = () => {
    if (!confirm) return;
    const { kind, ids } = confirm;
    const done = (msg: string) => () => { toast.success(msg); setConfirm(null); setSelectedIds(selectedIds.filter((id) => !ids.includes(id))); };
    const fail = (error: Error) => { toast.error(error.message); setConfirm(null); };
    if (kind === 'delete') mutations.remove.mutate(ids, { onSuccess: done(ids.length > 1 ? `${ids.length} employees deleted successfully.` : 'Employee deleted successfully.'), onError: fail });
    else mutations.setActive.mutate({ ids, isActive: kind === 'unarchive' }, {
      onSuccess: done(`${ids.length > 1 ? `${ids.length} employees` : 'Employee'} ${kind === 'archive' ? 'archived' : 'un-archived'} successfully.`), onError: fail,
    });
  };

  const statusChips: QuickFilter[] = [{ key: 'is_active', value: 'false', label: 'Inactive', dot: 'bg-offline' }, { key: 'is_active', value: 'true', label: 'Active', dot: 'bg-online' }];

  return (
    <ListPage<EmployeeListRow>
      title="Employees" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => setFilterOpen(true)} filters={chips} onRemoveFilter={removeFilter} onClearFilters={clearAll} onSaveFilter={saveFilter}
      toolbarStart={(
        <div className="flex gap-1" role="group" aria-label="View mode">
          {(['list', 'card'] as const).map((mode) => (
            <Button variant="bare" key={mode} type="button" aria-label={mode === 'list' ? 'List view' : 'Card view'} aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={cn('grid h-[38px] w-[50px] place-items-center rounded-md border bg-secondary transition-colors',
                viewMode === mode ? 'border-primary text-primary dark:bg-accent' : 'border-primary-line text-foreground hover:border-primary')}>
              {mode === 'list' ? <List className="size-[18px]" /> : <LayoutGrid className="size-4" />}
            </Button>
          ))}
        </div>
      )}
      toolbar={selectable && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            {canExport && (
              <DropdownMenuItem onSelect={() => employeeService.exportCsv(params, selectedIds)}>
                <Download className="size-4" /> {selectedIds.length ? `Export (${selectedIds.length})` : 'Export'}
              </DropdownMenuItem>
            )}
            {canExport && (canArchive || canDelete) && <DropdownMenuSeparator />}
            {canArchive && <DropdownMenuItem disabled={!selectedIds.length} onSelect={() => setConfirm({ kind: 'archive', ids: selectedIds })}><Archive className="size-4" /> Bulk Archive</DropdownMenuItem>}
            {canArchive && <DropdownMenuItem disabled={!selectedIds.length} onSelect={() => setConfirm({ kind: 'unarchive', ids: selectedIds })}><ArchiveRestore className="size-4" /> Bulk Un-Archive</DropdownMenuItem>}
            {canDelete && <DropdownMenuItem tone="danger" disabled={!selectedIds.length} onSelect={() => setConfirm({ kind: 'delete', ids: selectedIds })}><Trash2 className="size-4" /> Bulk Delete</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      createLabel="Create" onCreate={can(P.employee.create) ? () => navigate(paths.employee.create()) : undefined}
      quickFilters={<QuickFilters label="Status" items={statusChips} values={{ is_active: status }} onToggle={(_key, value) => setStatus(value as 'true' | 'false')} />}
      selectionBar={selectable && <SelectionBar total={total} selected={selectedIds.length} onSelectAll={() => void selectAll()} onClear={() => setSelectedIds([])} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      cards={viewMode === 'card' && rows.length ? <EmployeeCardGrid rows={rows} selected={selected} onToggle={selectable ? onToggle : undefined} {...handlers} /> : undefined}
      primaryColumn={EMPLOYEE_PRIMARY_COLUMN} columns={columns} emptyTitle="No employees found"
      sort={{ key: sort, order: order }} onSort={(value) => toggleSort(value as EmployeeSortKey)}
      selection={selectable ? { selected, onToggle, onTogglePage, label: (employeeListItem) => employeeListItem.full_name } : undefined}
      onRowClick={handlers.onOpen} rowAccent={(employeeListItem) => STATE_LOOK[employeeListItem.is_active ? 'confirmed' : 'none'].edge} rowActions={rowActions} actionsWidth={36 * (1 + [canExport, canArchive, canEdit, canDelete].filter(Boolean).length) + 5}
      actionsHeader={<ColumnChooser columns={orderedColumns} visible={visibleColumns} locked={EMPLOYEE_PRIMARY_COLUMN}
        onChange={(values) => setVisibleColumns(values)} onReorder={(values) => setColumnOrder(values)} onReset={() => { setVisibleColumns(DEFAULT_EMPLOYEE_COLUMNS); setColumnOrder([]); }} />}
      pagination={total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Employees" sections={sections} values={filterValues} onApply={applyFilters} />

      <ActionDialog open={!!confirm && confirm.kind !== 'delete'} busy={mutations.setActive.isPending} onOpenChange={(open) => !open && setConfirm(null)} onConfirm={runConfirm}
        confirmLabel="Confirm"
        message={confirm && confirm.kind !== 'delete'
          ? `Do you want to ${confirm.kind === 'archive' ? 'archive' : 'un-archive'} ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} employees`}?`
          : ''} />
      <DeleteConfirmationDialog open={!!confirm && confirm.kind === 'delete'}
        recordLabel={usage.data?.record_label ?? (confirm?.name ?? (confirm ? `${confirm.ids.length} employees` : ''))}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={runConfirm} onOpenChange={(open) => !open && setConfirm(null)} />
    </ListPage>
  );
}
