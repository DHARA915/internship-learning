import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, Bookmark, CircleX, Download, LayoutGrid, List, ListFilter, Settings, SquarePlus, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { fetchEmployeeIds, useEmployeeLookups, useEmployeeMutations, useEmployees } from '@/hooks/queries/employee/useEmployees';
import { DEFAULT_EMPLOYEE_COLUMNS, employeeListActions as A } from '@/store/slices/employee/employeeList.slice';
import { paths } from '@/routes/paths';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { EMPLOYEE_COLUMNS } from '../constants/columns';
import { employeeService } from '../services/employee.service';
import { EmployeeTable } from '../components/EmployeeTable';
import { EmployeeCardGrid } from '../components/EmployeeCardGrid';
import { EmployeeFilterDrawer } from '../components/EmployeeFilterDrawer';
import { ColumnChooser } from '../components/ColumnChooser';
import type { EmployeeFilters, EmployeeListItem, EmployeeLookups } from '../types/employee.types';

type Confirm = { kind: 'delete' | 'archive' | 'unarchive'; ids: number[]; name?: string } | null;

const FILTER_LABELS: Record<keyof EmployeeFilters, string> = {
  department_id: 'Department', job_position_id: 'Job Position', job_role_id: 'Job Role', work_type_id: 'Work Type',
  employee_type_id: 'Employee Type', shift_id: 'Shift', company_id: 'Company', reporting_manager_id: 'Reporting Manager',
  tag_id: 'Tag', gender: 'Gender', is_active: 'Active', email: 'Email', joined_from: 'Joined from', joined_to: 'Joined to',
};
const LOOKUP_OF: Partial<Record<keyof EmployeeFilters, keyof EmployeeLookups>> = {
  department_id: 'departments', job_position_id: 'jobPositions', job_role_id: 'jobRoles', work_type_id: 'workTypes',
  employee_type_id: 'employeeTypes', shift_id: 'shifts', company_id: 'companies', reporting_manager_id: 'managers', tag_id: 'tags',
};
const chipValue = (k: keyof EmployeeFilters, v: string, l?: EmployeeLookups) => {
  if (k === 'is_active') return v === 'true' ? 'Yes' : 'No';
  const list = LOOKUP_OF[k] && l?.[LOOKUP_OF[k]!];
  return (list as { id: number; name: string }[] | undefined)?.find((o) => String(o.id) === v)?.name ?? v;
};

export default function EmployeeListPage() {
  useDocumentTitle('Employees');
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const s = useAppSelector((st) => st.employeeList);
  const [searchText, setSearchText] = useState(s.search);
  const search = useDebounce(searchText, 300);
  useEffect(() => { if (search !== s.search) dispatch(A.setSearch(search)); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Saved filter ("Save" button) is applied when the page opens with no filters set.
    const saved = storage.get<{ filters: EmployeeFilters; search: string } | null>(STORAGE_KEYS.employeeSavedFilter, null);
    if (saved && !s.search && Object.keys(s.filters).length === 0) {
      dispatch(A.setFilters(saved.filters));
      if (saved.search) { setSearchText(saved.search); dispatch(A.setSearch(saved.search)); }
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
  const columns = EMPLOYEE_COLUMNS.filter((c) => s.visibleColumns.includes(c.key));
  const activeFilters = Object.entries(s.filters).filter(([, v]) => v) as [keyof EmployeeFilters, string][];
  const status = s.filters.is_active;
  const filterCount = activeFilters.length + (s.search ? 1 : 0);
  const clearAll = () => { setSearchText(''); dispatch(A.setSearch('')); dispatch(A.setFilters({})); storage.remove(STORAGE_KEYS.employeeSavedFilter); };
  const saveFilter = () => { storage.set(STORAGE_KEYS.employeeSavedFilter, { filters: s.filters, search: s.search }); toast.success('Filter saved. It will be applied next time you open Employees.'); };

  const handlers = useMemo(() => ({
    onOpen: (e: EmployeeListItem) => navigate(paths.employee.view(e.id)),
    onEdit: (e: EmployeeListItem) => navigate(paths.employee.edit(e.id)),
    onExport: (e: EmployeeListItem) => employeeService.exportCsv({}, [e.id]),
    onToggleActive: (e: EmployeeListItem) => setConfirm({ kind: e.is_active ? 'archive' : 'unarchive', ids: [e.id], name: e.full_name }),
    onDelete: (e: EmployeeListItem) => setConfirm({ kind: 'delete', ids: [e.id], name: e.full_name }),
  }), [navigate]);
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
  const setStatus = (v: 'true' | 'false') => {
    const next = { ...s.filters };
    if (next.is_active === v) delete next.is_active; else next.is_active = v;
    dispatch(A.setFilters(next));
  };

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
  const busy = m.remove.isPending || m.setActive.isPending;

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
            {filterCount > 0 && (
              <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{filterCount}</span>
            )}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => employeeService.exportCsv(params, s.selectedIds)}>
                <Download className="size-4" /> {s.selectedIds.length ? `Export (${s.selectedIds.length})` : 'Export'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={!s.selectedIds.length} onSelect={() => setConfirm({ kind: 'archive', ids: s.selectedIds })}><Archive className="size-4" /> Bulk Archive</DropdownMenuItem>
              <DropdownMenuItem disabled={!s.selectedIds.length} onSelect={() => setConfirm({ kind: 'unarchive', ids: s.selectedIds })}><ArchiveRestore className="size-4" /> Bulk Un-Archive</DropdownMenuItem>
              <DropdownMenuItem tone="danger" disabled={!s.selectedIds.length} onSelect={() => setConfirm({ kind: 'delete', ids: s.selectedIds })}><Trash2 className="size-4" /> Bulk Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => navigate(paths.employee.create())}><SquarePlus className="size-4" /> Create</Button>
        </div>
      </div>

      {/* Applied filters (Horilla): "Filters:" pill, chips, Save, clear-all */}
      {filterCount > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          <span className="inline-flex h-8 items-center rounded-full bg-primary px-4 text-[13px] font-bold text-white">Filters:</span>
          {s.search && <Chip label="Search" value={s.search} onRemove={() => { setSearchText(''); dispatch(A.setSearch('')); }} />}
          {activeFilters.map(([k, v]) => <Chip key={k} label={FILTER_LABELS[k]} value={chipValue(k, v, lookups)} onRemove={() => dispatch(A.removeFilter(k))} />)}
          <button type="button" onClick={saveFilter} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-success px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90">
            <Bookmark className="size-3.5" /> Save
          </button>
          <button type="button" onClick={clearAll} aria-label="Clear all filters" title="Clear all filters"
            className="grid h-8 w-10 place-items-center rounded-full bg-primary text-white transition-colors hover:bg-primary-active">
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Select / status */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {s.selectedIds.length === 0 ? (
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
        ) : list.isPending ? (
          <div className="space-y-1 p-1" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-10 animate-pulse rounded-sm bg-muted" />)}</div>
        ) : !rows.length ? (
          <EmptyState title="No employees found">
            {(activeFilters.length > 0 || s.search) && <Button variant="link" className="text-xs" onClick={() => { setSearchText(''); dispatch(A.setSearch('')); dispatch(A.setFilters({})); }}>Clear filters</Button>}
          </EmptyState>
        ) : s.viewMode === 'card' ? (
          <EmployeeCardGrid rows={rows} selected={selected} onToggle={onToggle} {...handlers} />
        ) : (
          <EmployeeTable rows={rows} columns={columns} sort={s.sort} order={s.order} onSort={(k) => dispatch(A.toggleSort(k))}
            selected={selected} onToggle={onToggle} onTogglePage={onTogglePage} {...handlers}
            columnChooser={<ColumnChooser visible={s.visibleColumns} onChange={(v) => dispatch(A.setVisibleColumns(v))}
              onReset={() => dispatch(A.setVisibleColumns(DEFAULT_EMPLOYEE_COLUMNS))} />} />
        )}
        {total > 0 && (
          <Pagination page={s.page} perPage={s.perPage} total={total} onPage={(p) => dispatch(A.setPage(p))} onPerPage={(n) => dispatch(A.setPerPage(n))} />
        )}
      </div>

      <EmployeeFilterDrawer open={filterOpen} onOpenChange={setFilterOpen} search={s.search} filters={s.filters} lookups={lookups}
        onApply={(f, name) => { dispatch(A.setFilters(f)); setSearchText(name); dispatch(A.setSearch(name)); setFilterOpen(false); }} />

      <ConfirmDialog open={!!confirm} busy={busy} onOpenChange={(o) => !o && setConfirm(null)} onConfirm={runConfirm}
        confirmLabel={confirm?.kind === 'delete' ? 'Delete' : 'Confirm'}
        message={confirm && (confirm.kind === 'delete'
          ? `Do you want to delete ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} employees`}? This cannot be undone.`
          : `Do you want to ${confirm.kind === 'archive' ? 'archive' : 'un-archive'} ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} employees`}?`)} />
    </div>
  );
}

function Chip({ label, value, onRemove }: { label: string; value: string; onRemove: () => void }) {
  return (
    <span className="inline-flex h-8 items-center gap-2 rounded-full border border-primary bg-card pr-1.5 pl-3 text-[13px] font-semibold text-foreground">
      {label}:&nbsp;{value}
      <button type="button" aria-label={`Remove ${label} filter`} onClick={onRemove} className="grid place-items-center text-primary hover:text-primary-active">
        <CircleX className="size-[18px]" />
      </button>
    </span>
  );
}
