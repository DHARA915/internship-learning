import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Download, ListFilter, Settings, SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { fetchContractIds, useContractMutations, useContracts } from '@/hooks/queries/payroll/useContracts';
import { contractListActions as A, DEFAULT_CONTRACT_FILTERS } from '@/store/slices/payroll/contractList.slice';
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
import { CONTRACT_PRIMARY_COLUMN, contractColumns } from '../constants/columns';
import { contractFilterSections } from '../constants/filters';
import { STATUS_ORDER, STATUS_STYLE } from '../constants/contract.status';
import { contractService } from '../services/contract.service';
import { ContractFormDialog } from '../components/ContractFormDialog';
import { ContractDetailDialog } from '../components/ContractDetailDialog';
import type { ContractFilters, ContractListItem, ContractSortKey, ContractStatus } from '../types/contract.types';

type Confirm = { ids: number[]; name?: string } | null;
type Saved = { filters: ContractFilters; search: string };

/** /payroll/view-contract — Horilla "Contracts": search, filter drawer, status legend, inline status, create / edit / view / delete, export. */
export default function ContractListPage() {
  useDocumentTitle('Contracts');
  const dispatch = useAppDispatch();
  const s = useAppSelector((st) => st.contractList);
  const [searchText, setSearchText] = useState(s.search);
  const search = useDebounce(searchText, 300);
  useEffect(() => { if (search !== s.search) dispatch(A.setSearch(search)); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const setSearch = useCallback((v: string) => { setSearchText(v); dispatch(A.setSearch(v)); }, [dispatch]);
  useEffect(() => {
    // A saved filter ("Save") replaces the default Draft + Active view when the page opens.
    const saved = storage.get<Saved | null>(STORAGE_KEYS.contractSavedFilter, null);
    const untouched = !s.search && JSON.stringify(s.filters) === JSON.stringify(DEFAULT_CONTRACT_FILTERS);
    if (saved && untouched) { dispatch(A.setFilters(saved.filters)); if (saved.search) setSearch(saved.search); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = useMemo(() => ({ page: s.page, per_page: s.perPage, sort: s.sort, order: s.order, search: s.search || undefined, ...s.filters }),
    [s.page, s.perPage, s.sort, s.order, s.search, s.filters]);
  const list = useContracts(params);
  const { data: lookups } = useEmployeeLookups();
  const m = useContractMutations();
  const { can, isSelf, isSuperAdmin } = usePermission();
  // Nobody changes their own contract (separation of duties), so own rows get no edit / delete.
  const canChange = (key: string, r: ContractListItem) => can(key) && (isSuperAdmin || !isSelf(r.employee_id));
  const canEdit = can(P.contract.edit);
  const canDelete = can(P.contract.delete);
  const canExport = can(P.contract.export);
  const [filterOpen, setFilterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [formTarget, setFormTarget] = useState<number | 'new' | null>(null);
  const [viewId, setViewId] = useState<number | null>(null);

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selected = useMemo(() => new Set(s.selectedIds), [s.selectedIds]);

  const sections = useMemo(() => contractFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...s.filters, search: s.search || undefined }), [s.filters, s.search]);
  const chips = describeFilters(sections, filterValues);
  const applyFilters = (v: FilterValues) => {
    const { search: name = '', ...rest } = v;
    dispatch(A.setFilters(rest as ContractFilters));
    setSearch(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => (key === 'search' ? setSearch('') : dispatch(A.removeFilter(key as keyof ContractFilters)));
  const clearAll = () => { applyFilters({}); storage.remove(STORAGE_KEYS.contractSavedFilter); };
  const saveFilter = () => {
    storage.set(STORAGE_KEYS.contractSavedFilter, { filters: s.filters, search: s.search } satisfies Saved);
    toast.success('Filter saved. It will be applied next time you open Contracts.');
  };
  const statuses = (s.filters.contract_status ?? '').split(',').filter(Boolean);

  const changeStatus = useCallback((r: ContractListItem, status: ContractStatus) => {
    m.setStatus.mutate({ id: r.id, status }, {
      onSuccess: () => toast.success(`Contract status changed to ${STATUS_STYLE[status].label}.`),
      onError: (e) => toast.error(e.message),
    });
  }, [m.setStatus]);
  const columns = useMemo(() => orderColumns(contractColumns(canEdit ? changeStatus : undefined), s.columnOrder), [canEdit, changeStatus, s.columnOrder]);
  const shownColumns = columns.filter((c) => s.visibleColumns.includes(c.key));

  const onToggle = useCallback((id: number) => dispatch(A.toggleSelected(id)), [dispatch]);
  const onTogglePage = () => {
    const ids = rows.map((r) => r.id);
    const all = ids.every((id) => selected.has(id));
    dispatch(A.setSelected(all ? s.selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...s.selectedIds, ...ids])]));
  };
  const selectAll = async () => {
    try { dispatch(A.setSelected(await fetchContractIds(params))); } catch (e) { toast.error((e as Error).message); }
  };

  const runDelete = () => {
    if (!confirm) return;
    const { ids } = confirm;
    m.remove.mutate(ids, {
      onSuccess: (n) => {
        toast.success(n > 1 ? `${n} contracts deleted successfully.` : 'Contract deleted successfully.');
        dispatch(A.setSelected(s.selectedIds.filter((id) => !ids.includes(id))));
        if (viewId && ids.includes(viewId)) setViewId(null);
        setConfirm(null);
      },
      onError: (e) => { toast.error(e.message); setConfirm(null); },
    });
  };

  const rowActions = (canEdit || canDelete) ? (r: ContractListItem) => (
    <>
      {canChange(P.contract.edit, r) && <RowActionButton label={`Edit ${r.contract_name}`} onClick={() => setFormTarget(r.id)}><SquarePen /></RowActionButton>}
      {canChange(P.contract.delete, r) && <RowActionButton tone="danger" label={`Delete ${r.contract_name}`} onClick={() => setConfirm({ ids: [r.id], name: r.contract_name })}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  const selectable = canExport || canDelete;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Contracts</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <ListFilter className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {selectable && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {canExport && (
                  <DropdownMenuItem onSelect={() => contractService.exportCsv(params, s.selectedIds)}>
                    <Download className="size-4" /> {s.selectedIds.length ? `Export (${s.selectedIds.length})` : 'Export'}
                  </DropdownMenuItem>
                )}
                {canExport && canDelete && <DropdownMenuSeparator />}
                {canDelete && (
                  <DropdownMenuItem tone="danger" disabled={!s.selectedIds.length} onSelect={() => setConfirm({ ids: s.selectedIds })}>
                    <Trash2 className="size-4" /> Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {can(P.contract.create) && <Button onClick={() => setFormTarget('new')}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>

      <AppliedFilters items={chips} onRemove={removeFilter} onClearAll={clearAll} onSave={saveFilter} />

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
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUS_ORDER.map((st) => (
            <Button key={st} variant="outline" size="sm" aria-pressed={statuses.includes(st)} onClick={() => dispatch(A.toggleStatus(st))}
              className={cn('h-[34px] px-4', statuses.includes(st) && 'border-primary text-primary')}>
              <span className={cn('size-3 rounded-full', STATUS_STYLE[st].dot)} /> {STATUS_STYLE[st].label}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-md bg-card p-2 shadow-card">
        {list.isError ? (
          <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
        ) : (
          <DataTable<ContractListItem>
            rows={rows}
            loading={list.isPending}
            empty={<EmptyState title="No contracts found">{chips.length > 0 && <Button variant="link" className="text-xs" onClick={clearAll}>Clear filters</Button>}</EmptyState>}
            primaryColumn={CONTRACT_PRIMARY_COLUMN}
            columns={shownColumns}
            sort={{ key: s.sort, order: s.order }}
            onSort={(k) => dispatch(A.toggleSort(k as ContractSortKey))}
            selection={selectable ? { selected, onToggle, onTogglePage, label: (r) => r.contract_name } : undefined}
            rowAccent={(r) => STATUS_STYLE[r.contract_status]?.edge}
            onRowClick={(r) => setViewId(r.id)}
            rowActions={rowActions}
            actionsWidth={rowActions ? 110 : 56}
            actionsHeader={<ColumnChooser columns={columns} visible={s.visibleColumns} locked={CONTRACT_PRIMARY_COLUMN}
              onChange={(v) => dispatch(A.setVisibleColumns(v))} onReorder={(o) => dispatch(A.setColumnOrder(o))} onReset={() => dispatch(A.resetColumns())} />}
          />
        )}
        {total > 0 && <Pagination page={s.page} perPage={s.perPage} total={total} onPage={(p) => dispatch(A.setPage(p))} onPerPage={(n) => dispatch(A.setPerPage(n))} />}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Contracts" sections={sections} values={filterValues} onApply={applyFilters} />
      <ContractFormDialog target={formTarget} onClose={() => setFormTarget(null)} />
      <ContractDetailDialog id={viewId} ids={rows.map((r) => r.id)} onNavigate={setViewId} onClose={() => setViewId(null)}
        onEdit={canEdit ? (id) => { setViewId(null); setFormTarget(id); } : undefined}
        onDelete={canDelete ? (c) => setConfirm({ ids: [c.id], name: c.contract_name }) : undefined} />
      <ConfirmDialog open={!!confirm} busy={m.remove.isPending} onOpenChange={(o) => !o && setConfirm(null)} onConfirm={runDelete} confirmLabel="Delete"
        message={confirm && `Do you want to delete ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} contracts`}? This cannot be undone.`} />
    </div>
  );
}
