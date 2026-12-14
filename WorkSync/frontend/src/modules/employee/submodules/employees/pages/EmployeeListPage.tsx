import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, Download, Eye, LayoutGrid, List, Settings, SquarePen, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { useDebounce } from '@/hooks/common/useDebounce';
import { fetchEmployeeIds, useScopedLookups, useEmployeeMutations, useEmployees, useEmployeeUsage } from '@/hooks/queries/employee/useEmployees';
import { employeeListActions as A } from '@/store/slices/employee/employeeList.slice';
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
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { EMPLOYEE_COLUMNS, EMPLOYEE_PRIMARY_COLUMN } from '../constants/columns';
import { employeeFilterSections } from '../constants/filters';
import { employeeService } from '../services/employee.service';
import { EmployeeCardGrid } from '../components/EmployeeCardGrid';
import type { EmployeeFilters, EmployeeListItem, EmployeeRowHandlers, EmployeeSortKey } from '../types/employee.types';
import { STATE_LOOK } from '@/components/common/stateColors';

type Confirm = { kind: 'delete' | 'archive' | 'unarchive'; ids: number[]; name?: string } | null;
type Saved = { filters: EmployeeFilters; search: string };

export default function EmployeeListPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const employeeListState = useAppSelector((state) => state.employeeList);
  const [searchText, setSearchText] = useState(employeeListState.search);
  const search = useDebounce(searchText, 300);
  useEffect(() => { if (search !== employeeListState.search) dispatch(A.setSearch(search)); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSearch = useCallback((value: string) => { setSearchText(value); dispatch(A.setSearch(value)); }, [dispatch]);
  useEffect(() => {
    // Saved filter ("Save" button) is applied when the page opens with no filters set.
    const saved = storage.get<Saved | null>(STORAGE_KEYS.employeeSavedFilter, null);
    if (saved && !employeeListState.search && Object.keys(employeeListState.filters).length === 0) {
      dispatch(A.setFilters(saved.filters));
      if (saved.search) setSearch(saved.search);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = useMemo(() => ({ page: employeeListState.page, per_page: employeeListState.perPage, sort: employeeListState.sort, order: employeeListState.order, search: employeeListState.search || undefined, ...employeeListState.filters }),
    [employeeListState.page, employeeListState.perPage, employeeListState.sort, employeeListState.order, employeeListState.search, employeeListState.filters]);
  const list = useEmployees(params);
  const { data: lookups } = useScopedLookups(P.employee.view);
  const mutations = useEmployeeMutations();
  const [filterOpen, setFilterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const usage = useEmployeeUsage(confirm?.kind === 'delete' ? confirm.ids : []);

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selected = useMemo(() => new Set(employeeListState.selectedIds), [employeeListState.selectedIds]);
  const orderedColumns = useMemo(() => orderColumns(EMPLOYEE_COLUMNS, employeeListState.columnOrder), [employeeListState.columnOrder]);
  const columns = orderedColumns.filter((orderedColumn) => employeeListState.visibleColumns.includes(orderedColumn.key));

  // Filter drawer + chips share one config; 'search' is the Name or Badge ID field.
  const sections = useMemo(() => employeeFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...employeeListState.filters, search: employeeListState.search || undefined }), [employeeListState.filters, employeeListState.search]);
  const chips = describeFilters(sections, filterValues);
  const applyFilters = (currentFilterValues: FilterValues) => {
    const { search: name = '', ...rest } = currentFilterValues;
    dispatch(A.setFilters(rest as EmployeeFilters));
    setSearch(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => (key === 'search' ? setSearch('') : dispatch(A.removeFilter(key as keyof EmployeeFilters)));
  const clearAll = () => { applyFilters({}); storage.remove(STORAGE_KEYS.employeeSavedFilter); };
  const saveFilter = () => {
    storage.set(STORAGE_KEYS.employeeSavedFilter, { filters: employeeListState.filters, search: employeeListState.search } satisfies Saved);
    toast.success('Filter saved. It will be applied next time you open Employees.');
  };
  const status = employeeListState.filters.is_active;
  const setStatus = (value: 'true' | 'false') => {
    const next = { ...employeeListState.filters };
    if (next.is_active === value) delete next.is_active; else next.is_active = value;
    dispatch(A.setFilters(next));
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
  const onToggle = useCallback((id: number) => dispatch(A.toggleSelected(id)), [dispatch]);
  const onTogglePage = () => {
    const ids = rows.map((row) => row.id);
    const all = ids.every((id) => selected.has(id));
    dispatch(A.setSelected(all ? employeeListState.selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...employeeListState.selectedIds, ...ids])]));
  };
  const selectAll = async () => {
    try { dispatch(A.setSelected(await fetchEmployeeIds({ ...params, page: undefined, per_page: undefined }))); }
    catch (error) { toast.error((error as Error).message); }
  };

  const rowActions = (employeeListItem: EmployeeListItem) => (
    <>
      {handlers.onExport && <RowActionButton label={`Export ${employeeListItem.full_name}`} onClick={() => handlers.onExport?.(employeeListItem)}><Download /></RowActionButton>}
      <RowActionButton label={`View ${employeeListItem.full_name}`} onClick={() => handlers.onOpen(employeeListItem)}><Eye /></RowActionButton>
      {handlers.onToggleActive && (
        <RowActionButton tone="danger" label={`${employeeListItem.is_active ? 'Archive' : 'Un-archive'} ${employeeListItem.full_name}`} onClick={() => handlers.onToggleActive?.(employeeListItem)}>
          {employeeListItem.is_active ? <Archive /> : <ArchiveRestore />}
        </RowActionButton>
      )}
      {handlers.onEdit && <RowActionButton label={`Edit ${employeeListItem.full_name}`} onClick={() => handlers.onEdit?.(employeeListItem)}><SquarePen /></RowActionButton>}
      {handlers.onDelete && <RowActionButton tone="danger" label={`Delete ${employeeListItem.full_name}`} onClick={() => handlers.onDelete?.(employeeListItem)}><Trash2 /></RowActionButton>}
    </>
  );

  const runConfirm = () => {
    if (!confirm) return;
    const { kind, ids } = confirm;
    const done = (msg: string) => () => { toast.success(msg); setConfirm(null); dispatch(A.setSelected(employeeListState.selectedIds.filter((id) => !ids.includes(id)))); };
    const fail = (error: Error) => { toast.error(error.message); setConfirm(null); };
    if (kind === 'delete') mutations.remove.mutate(ids, { onSuccess: done(ids.length > 1 ? `${ids.length} employees deleted successfully.` : 'Employee deleted successfully.'), onError: fail });
    else mutations.setActive.mutate({ ids, isActive: kind === 'unarchive' }, {
      onSuccess: done(`${ids.length > 1 ? `${ids.length} employees` : 'Employee'} ${kind === 'archive' ? 'archived' : 'un-archived'} successfully.`), onError: fail,
    });
  };

  const statusChips: QuickFilter[] = [{ key: 'is_active', value: 'false', label: 'Inactive', dot: 'bg-offline' }, { key: 'is_active', value: 'true', label: 'Active', dot: 'bg-online' }];

  return (
    <ListPage<EmployeeListItem>
      title="Employees" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => setFilterOpen(true)} filters={chips} onRemoveFilter={removeFilter} onClearFilters={clearAll} onSaveFilter={saveFilter}
      toolbarStart={(
        <div className="flex gap-1" role="group" aria-label="View mode">
          {(['list', 'card'] as const).map((mode) => (
            <Button variant="bare" key={mode} type="button" aria-label={mode === 'list' ? 'List view' : 'Card view'} aria-pressed={employeeListState.viewMode === mode}
              onClick={() => dispatch(A.setViewMode(mode))}
              className={cn('grid h-[38px] w-[50px] place-items-center rounded-md border bg-secondary transition-colors',
                employeeListState.viewMode === mode ? 'border-primary text-primary dark:bg-accent' : 'border-primary-line text-foreground hover:border-primary')}>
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
              <DropdownMenuItem onSelect={() => employeeService.exportCsv(params, employeeListState.selectedIds)}>
                <Download className="size-4" /> {employeeListState.selectedIds.length ? `Export (${employeeListState.selectedIds.length})` : 'Export'}
              </DropdownMenuItem>
            )}
            {canExport && (canArchive || canDelete) && <DropdownMenuSeparator />}
            {canArchive && <DropdownMenuItem disabled={!employeeListState.selectedIds.length} onSelect={() => setConfirm({ kind: 'archive', ids: employeeListState.selectedIds })}><Archive className="size-4" /> Bulk Archive</DropdownMenuItem>}
            {canArchive && <DropdownMenuItem disabled={!employeeListState.selectedIds.length} onSelect={() => setConfirm({ kind: 'unarchive', ids: employeeListState.selectedIds })}><ArchiveRestore className="size-4" /> Bulk Un-Archive</DropdownMenuItem>}
            {canDelete && <DropdownMenuItem tone="danger" disabled={!employeeListState.selectedIds.length} onSelect={() => setConfirm({ kind: 'delete', ids: employeeListState.selectedIds })}><Trash2 className="size-4" /> Bulk Delete</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      createLabel="Create" onCreate={can(P.employee.create) ? () => navigate(paths.employee.create()) : undefined}
      quickFilters={<QuickFilters label="Status" items={statusChips} values={{ is_active: status }} onToggle={(_key, value) => setStatus(value as 'true' | 'false')} />}
      selectionBar={selectable && <SelectionBar total={total} selected={employeeListState.selectedIds.length} onSelectAll={() => void selectAll()} onClear={() => dispatch(A.setSelected([]))} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      cards={employeeListState.viewMode === 'card' && rows.length ? <EmployeeCardGrid rows={rows} selected={selected} onToggle={selectable ? onToggle : undefined} {...handlers} /> : undefined}
      primaryColumn={EMPLOYEE_PRIMARY_COLUMN} columns={columns} emptyTitle="No employees found"
      sort={{ key: employeeListState.sort, order: employeeListState.order }} onSort={(value) => dispatch(A.toggleSort(value as EmployeeSortKey))}
      selection={selectable ? { selected, onToggle, onTogglePage, label: (employeeListItem) => employeeListItem.full_name } : undefined}
      onRowClick={handlers.onOpen} rowAccent={(employeeListItem) => STATE_LOOK[employeeListItem.is_active ? 'confirmed' : 'none'].edge} rowActions={rowActions} actionsWidth={36 * (1 + [canExport, canArchive, canEdit, canDelete].filter(Boolean).length) + 5}
      actionsHeader={<ColumnChooser columns={orderedColumns} visible={employeeListState.visibleColumns} locked={EMPLOYEE_PRIMARY_COLUMN}
        onChange={(values) => dispatch(A.setVisibleColumns(values))} onReorder={(values) => dispatch(A.setColumnOrder(values))} onReset={() => dispatch(A.resetColumns())} />}
      pagination={total > 0 && <Pagination page={employeeListState.page} perPage={employeeListState.perPage} total={total} onPage={(page) => dispatch(A.setPage(page))} onPerPage={(perPage) => dispatch(A.setPerPage(perPage))} />}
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
