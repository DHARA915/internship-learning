import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, Download, Eye, LayoutGrid, List, ListFilter, Settings, SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { fetchEmployeeIds, useEmployeeLookups, useEmployeeMutations, useEmployees } from '@/hooks/queries/employee/useEmployees';
import { employeeListActions as A } from '@/store/slices/employee/employeeList.slice';
import { paths } from '@/routes/paths';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { DataTable, RowActionButton } from '@/components/common/DataTable';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { FilterDrawer, AppliedFilters, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { EMPLOYEE_COLUMNS, EMPLOYEE_PRIMARY_COLUMN } from '../constants/columns';
import { employeeFilterSections } from '../constants/filters';
import { employeeService } from '../services/employee.service';
import { EmployeeCardGrid } from '../components/EmployeeCardGrid';
import type { EmployeeFilters, EmployeeListItem, EmployeeRowHandlers, EmployeeSortKey } from '../types/employee.types';

type Confirm = { kind: 'delete' | 'archive' | 'unarchive'; ids: number[]; name?: string } | null;
type Saved = { filters: EmployeeFilters; search: string };

export default function EmployeeListPage() {
  useDocumentTitle('Employees');
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const s = useAppSelector((st) => st.employeeList);
  const [searchText, setSearchText] = useState(s.search);
  const search = useDebounce(searchText, 300);
  useEffect(() => { if (search !== s.search) dispatch(A.setSearch(search)); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSearch = useCallback((v: string) => { setSearchText(v); dispatch(A.setSearch(v)); }, [dispatch]);
  useEffect(() => {
    // Saved filter ("Save" button) is applied when the page opens with no filters set.
    const saved = storage.get<Saved | null>(STORAGE_KEYS.employeeSavedFilter, null);
    if (saved && !s.search && Object.keys(s.filters).length === 0) {
      dispatch(A.setFilters(saved.filters));
      if (saved.search) setSearch(saved.search);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = useMemo(() => ({ page: s.page, per_page: s.perPage, sort: s.sort, order: s.order, search: s.search || undefined, ...s.filters }),
    [s.page, s.perPage, s.sort, s.order, s.search, s.filters]);
  const list = useEmployees(params);
  const { data: lookups } = useEmployeeLookups();
  const m = useEmployeeMutations();
  const [filterOpen, setFilterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selected = useMemo(() => new Set(s.selectedIds), [s.selectedIds]);
  const orderedColumns = useMemo(() => orderColumns(EMPLOYEE_COLUMNS, s.columnOrder), [s.columnOrder]);
  const columns = orderedColumns.filter((c) => s.visibleColumns.includes(c.key));

  // Filter drawer + chips share one config; 'search' is the Name or Badge ID field.
  const sections = useMemo(() => employeeFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...s.filters, search: s.search || undefined }), [s.filters, s.search]);
  const chips = describeFilters(sections, filterValues);
  const applyFilters = (v: FilterValues) => {
    const { search: name = '', ...rest } = v;
    dispatch(A.setFilters(rest as EmployeeFilters));
    setSearch(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => (key === 'search' ? setSearch('') : dispatch(A.removeFilter(key as keyof EmployeeFilters)));
  const clearAll = () => { applyFilters({}); storage.remove(STORAGE_KEYS.employeeSavedFilter); };
  const saveFilter = () => {
    storage.set(STORAGE_KEYS.employeeSavedFilter, { filters: s.filters, search: s.search } satisfies Saved);
    toast.success('Filter saved. It will be applied next time you open Employees.');
  };
  const status = s.filters.is_active;
  const setStatus = (v: 'true' | 'false') => {
    const next = { ...s.filters };
    if (next.is_active === v) delete next.is_active; else next.is_active = v;
    dispatch(A.setFilters(next));
  };

  const { can } = usePermission();
  const canEdit = can(P.employee.edit);
  const canArchive = can(P.employee.archive);
  const canDelete = can(P.employee.delete);
  const canExport = can(P.employee.export);
  const selectable = canExport || canArchive || canDelete;
  const handlers: EmployeeRowHandlers = useMemo(() => ({
    onOpen: (e) => navigate(paths.employee.view(e.id)),
    onEdit: canEdit ? (e) => navigate(paths.employee.edit(e.id)) : undefined,
    onExport: canExport ? (e) => employeeService.exportCsv({}, [e.id]) : undefined,
    onToggleActive: canArchive ? (e) => setConfirm({ kind: e.is_active ? 'archive' : 'unarchive', ids: [e.id], name: e.full_name }) : undefined,
    onDelete: canDelete ? (e) => setConfirm({ kind: 'delete', ids: [e.id], name: e.full_name }) : undefined,
  }), [navigate, canEdit, canExport, canArchive, canDelete]);
  const onToggle = useCallback((id: number) => dispatch(A.toggleSelected(id)), [dispatch]);
  const onTogglePage = () => {
    const ids = rows.map((r) => r.id);
    const all = ids.every((id) => selected.has(id));
    dispatch(A.setSelected(all ? s.selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...s.selectedIds, ...ids])]));
  };
  const selectAll = async () => {
    try { dispatch(A.setSelected(await fetchEmployeeIds({ ...params, page: undefined, per_page: undefined }))); }
    catch (e) { toast.error((e as Error).message); }
  };

  const rowActions = (r: EmployeeListItem) => (
    <>
      {handlers.onExport && <RowActionButton label={`Export ${r.full_name}`} onClick={() => handlers.onExport?.(r)}><Download /></RowActionButton>}
      <RowActionButton label={`View ${r.full_name}`} onClick={() => handlers.onOpen(r)}><Eye /></RowActionButton>
      {handlers.onToggleActive && (
        <RowActionButton tone="danger" label={`${r.is_active ? 'Archive' : 'Un-archive'} ${r.full_name}`} onClick={() => handlers.onToggleActive?.(r)}>
          {r.is_active ? <Archive /> : <ArchiveRestore />}
        </RowActionButton>
      )}
      {handlers.onEdit && <RowActionButton label={`Edit ${r.full_name}`} onClick={() => handlers.onEdit?.(r)}><SquarePen /></RowActionButton>}
      {handlers.onDelete && <RowActionButton tone="danger" label={`Delete ${r.full_name}`} onClick={() => handlers.onDelete?.(r)}><Trash2 /></RowActionButton>}
    </>
  );

  const runConfirm = () => {
    if (!confirm) return;
    const { kind, ids } = confirm;
    const done = (msg: string) => () => { toast.success(msg); setConfirm(null); dispatch(A.setSelected(s.selectedIds.filter((id) => !ids.includes(id)))); };
    const fail = (e: Error) => { toast.error(e.message); setConfirm(null); };
    if (kind === 'delete') m.remove.mutate(ids, { onSuccess: done(ids.length > 1 ? `${ids.length} employees deleted successfully.` : 'Employee deleted successfully.'), onError: fail });
    else m.setActive.mutate({ ids, isActive: kind === 'unarchive' }, {
      onSuccess: done(`${ids.length > 1 ? `${ids.length} employees` : 'Employee'} ${kind === 'archive' ? 'archived' : 'un-archived'} successfully.`), onError: fail,
    });
  };

  const empty = (
    <EmptyState title="No employees found">
      {chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}
    </EmptyState>
  );

  return (
    <div>
      {/* Title + toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Employees</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          <div className="flex gap-1" role="group" aria-label="View mode">
            {(['list', 'card'] as const).map((mode) => (
              <button key={mode} type="button" aria-label={mode === 'list' ? 'List view' : 'Card view'} aria-pressed={s.viewMode === mode}
                onClick={() => dispatch(A.setViewMode(mode))}
                className={cn('grid h-[38px] w-[50px] place-items-center rounded-md border bg-secondary transition-colors',
                  s.viewMode === mode ? 'border-primary text-primary dark:bg-accent' : 'border-primary-line text-foreground hover:border-primary')}>
                {mode === 'list' ? <List className="size-[18px]" /> : <LayoutGrid className="size-4" />}
              </button>
            ))}
          </div>
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {selectable && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {canExport && (
                  <DropdownMenuItem onSelect={() => employeeService.exportCsv(params, s.selectedIds)}>
                    <Download className="size-4" /> {s.selectedIds.length ? `Export (${s.selectedIds.length})` : 'Export'}
                  </DropdownMenuItem>
                )}
                {canExport && (canArchive || canDelete) && <DropdownMenuSeparator />}
                {canArchive && <DropdownMenuItem disabled={!s.selectedIds.length} onSelect={() => setConfirm({ kind: 'archive', ids: s.selectedIds })}><Archive className="size-4" /> Bulk Archive</DropdownMenuItem>}
                {canArchive && <DropdownMenuItem disabled={!s.selectedIds.length} onSelect={() => setConfirm({ kind: 'unarchive', ids: s.selectedIds })}><ArchiveRestore className="size-4" /> Bulk Un-Archive</DropdownMenuItem>}
                {canDelete && <DropdownMenuItem tone="danger" disabled={!s.selectedIds.length} onSelect={() => setConfirm({ kind: 'delete', ids: s.selectedIds })}><Trash2 className="size-4" /> Bulk Delete</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {can(P.employee.create) && <Button onClick={() => navigate(paths.employee.create())}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} onSave={saveFilter} />

      {/* Select / status */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!selectable ? null : s.selectedIds.length === 0 ? (
            <Button variant="outlinePrimary" size="sm" className="h-[34px] px-4" disabled={!total} onClick={() => void selectAll()}>Select ({total})</Button>
          ) : (
            <>
              <Button variant="outlinePrimary" size="sm" className="h-[34px] bg-accent px-4" onClick={() => dispatch(A.setSelected([]))}>Unselect All</Button>
              <span className="text-xs text-text-soft"><strong className="text-primary">{s.selectedIds.length}</strong> selected</span>
            </>
          )}
        </div>
        <div className="flex gap-2">
          {([['false', 'Inactive', 'bg-offline'], ['true', 'Active', 'bg-online']] as const).map(([v, text, dot]) => (
            <Button key={v} variant="outline" size="sm" aria-pressed={status === v} onClick={() => setStatus(v)}
              className={cn('h-[34px] px-4', status === v && 'border-primary text-primary')}>
              <span className={cn('size-3 rounded-full', dot)} /> {text}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-md bg-card p-2 shadow-card">
        {list.isError ? (
          <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
        ) : s.viewMode === 'card' && rows.length ? (
          <EmployeeCardGrid rows={rows} selected={selected} onToggle={selectable ? onToggle : undefined} {...handlers} />
        ) : (
          <DataTable<EmployeeListItem>
            rows={rows}
            loading={list.isPending}
            empty={empty}
            primaryColumn={EMPLOYEE_PRIMARY_COLUMN}
            columns={columns}
            sort={{ key: s.sort, order: s.order }}
            onSort={(k) => dispatch(A.toggleSort(k as EmployeeSortKey))}
            selection={selectable ? { selected, onToggle, onTogglePage, label: (r) => r.full_name } : undefined}
            onRowClick={handlers.onOpen}
            rowActions={rowActions}
            actionsWidth={36 * (1 + [canExport, canArchive, canEdit, canDelete].filter(Boolean).length) + 5}
            actionsHeader={<ColumnChooser columns={orderedColumns} visible={s.visibleColumns} locked={EMPLOYEE_PRIMARY_COLUMN}
              onChange={(v) => dispatch(A.setVisibleColumns(v))} onReorder={(o) => dispatch(A.setColumnOrder(o))} onReset={() => dispatch(A.resetColumns())} />}
          />
        )}
        {total > 0 && (
          <Pagination page={s.page} perPage={s.perPage} total={total} onPage={(p) => dispatch(A.setPage(p))} onPerPage={(n) => dispatch(A.setPerPage(n))} />
        )}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Employees" sections={sections} values={filterValues} onApply={applyFilters} />

      <ConfirmDialog open={!!confirm} busy={m.remove.isPending || m.setActive.isPending} onOpenChange={(o) => !o && setConfirm(null)} onConfirm={runConfirm}
        confirmLabel={confirm?.kind === 'delete' ? 'Delete' : 'Confirm'}
        message={confirm && (confirm.kind === 'delete'
          ? `Do you want to delete ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} employees`}? This cannot be undone.`
          : `Do you want to ${confirm.kind === 'archive' ? 'archive' : 'un-archive'} ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} employees`}?`)} />
    </div>
  );
}
