import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Download, ListFilter, Settings, SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { fetchContractIds, useContractMutations, useContracts } from '@/hooks/queries/payroll/useContracts';
import { contractListActions as A, DEFAULT_CONTRACT_FILTERS } from '@/store/slices/payroll/contractList.slice';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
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
  const contractListState = useAppSelector((state) => state.contractList);
  const [searchText, setSearchText] = useState(contractListState.search);
  const search = useDebounce(searchText, 300);
  useEffect(() => { if (search !== contractListState.search) dispatch(A.setSearch(search)); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const setSearch = useCallback((value: string) => { setSearchText(value); dispatch(A.setSearch(value)); }, [dispatch]);
  useEffect(() => {
    // A saved filter ("Save") replaces the default Draft + Active view when the page opens.
    const saved = storage.get<Saved | null>(STORAGE_KEYS.contractSavedFilter, null);
    const untouched = !contractListState.search && JSON.stringify(contractListState.filters) === JSON.stringify(DEFAULT_CONTRACT_FILTERS);
    if (saved && untouched) { dispatch(A.setFilters(saved.filters)); if (saved.search) setSearch(saved.search); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = useMemo(() => ({ page: contractListState.page, per_page: contractListState.perPage, sort: contractListState.sort, order: contractListState.order, search: contractListState.search || undefined, ...contractListState.filters }),
    [contractListState.page, contractListState.perPage, contractListState.sort, contractListState.order, contractListState.search, contractListState.filters]);
  const list = useContracts(params);
  const { data: lookups } = useScopedLookups(P.contract.view);
  const mutations = useContractMutations();
  const { can, isSelf, isSuperAdmin } = usePermission();
  // Nobody changes their own contract (separation of duties), so own rows get no edit / delete.
  const canChange = (key: string, contractListItem: ContractListItem) => can(key) && (isSuperAdmin || !isSelf(contractListItem.employee_id));
  const canEdit = can(P.contract.edit);
  const canDelete = can(P.contract.delete);
  const canExport = can(P.contract.export);
  const [filterOpen, setFilterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [formTarget, setFormTarget] = useState<number | 'new' | null>(null);
  const [viewId, setViewId] = useState<number | null>(null);

  const rows = list.data?.data ?? [];
  const total = list.data?.total ?? 0;
  const selected = useMemo(() => new Set(contractListState.selectedIds), [contractListState.selectedIds]);

  const sections = useMemo(() => contractFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...contractListState.filters, search: contractListState.search || undefined }), [contractListState.filters, contractListState.search]);
  const chips = describeFilters(sections, filterValues);
  const applyFilters = (currentFilterValues: FilterValues) => {
    const { search: name = '', ...rest } = currentFilterValues;
    dispatch(A.setFilters(rest as ContractFilters));
    setSearch(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => (key === 'search' ? setSearch('') : dispatch(A.removeFilter(key as keyof ContractFilters)));
  const clearAll = () => { applyFilters({}); storage.remove(STORAGE_KEYS.contractSavedFilter); };
  const saveFilter = () => {
    storage.set(STORAGE_KEYS.contractSavedFilter, { filters: contractListState.filters, search: contractListState.search } satisfies Saved);
    toast.success('Filter saved. It will be applied next time you open Contracts.');
  };
  const statuses = (contractListState.filters.contract_status ?? '').split(',').filter(Boolean);

  const changeStatus = useCallback((contractListItem: ContractListItem, status: ContractStatus) => {
    mutations.setStatus.mutate({ id: contractListItem.id, status }, {
      onSuccess: () => toast.success(`Contract status changed to ${STATUS_STYLE[status].label}.`),
      onError: (error) => toast.error(error.message),
    });
  }, [mutations.setStatus]);
  const columns = useMemo(() => orderColumns(contractColumns(canEdit ? changeStatus : undefined), contractListState.columnOrder), [canEdit, changeStatus, contractListState.columnOrder]);
  const shownColumns = columns.filter((column) => contractListState.visibleColumns.includes(column.key));

  const onToggle = useCallback((id: number) => dispatch(A.toggleSelected(id)), [dispatch]);
  const onTogglePage = () => {
    const ids = rows.map((row) => row.id);
    const all = ids.every((id) => selected.has(id));
    dispatch(A.setSelected(all ? contractListState.selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...contractListState.selectedIds, ...ids])]));
  };
  const selectAll = async () => {
    try { dispatch(A.setSelected(await fetchContractIds(params))); } catch (error) { toast.error((error as Error).message); }
  };

  const runDelete = () => {
    if (!confirm) return;
    const { ids } = confirm;
    mutations.remove.mutate(ids, {
      onSuccess: (count) => {
        toast.success(count > 1 ? `${count} contracts deleted successfully.` : 'Contract deleted successfully.');
        dispatch(A.setSelected(contractListState.selectedIds.filter((id) => !ids.includes(id))));
        if (viewId && ids.includes(viewId)) setViewId(null);
        setConfirm(null);
      },
      onError: (error) => { toast.error(error.message); setConfirm(null); },
    });
  };

  const rowActions = (canEdit || canDelete) ? (contractListItem: ContractListItem) => (
    <>
      {canChange(P.contract.edit, contractListItem) && <RowActionButton label={`Edit ${contractListItem.contract_name}`} onClick={() => setFormTarget(contractListItem.id)}><SquarePen /></RowActionButton>}
      {canChange(P.contract.delete, contractListItem) && <RowActionButton tone="danger" label={`Delete ${contractListItem.contract_name}`} onClick={() => setConfirm({ ids: [contractListItem.id], name: contractListItem.contract_name })}><Trash2 /></RowActionButton>}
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
                  <DropdownMenuItem onSelect={() => contractService.exportCsv(params, contractListState.selectedIds)}>
                    <Download className="size-4" /> {contractListState.selectedIds.length ? `Export (${contractListState.selectedIds.length})` : 'Export'}
                  </DropdownMenuItem>
                )}
                {canExport && canDelete && <DropdownMenuSeparator />}
                {canDelete && (
                  <DropdownMenuItem tone="danger" disabled={!contractListState.selectedIds.length} onSelect={() => setConfirm({ ids: contractListState.selectedIds })}>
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
          {selectable && <SelectionBar total={total} selected={contractListState.selectedIds.length} onSelectAll={() => void selectAll()} onClear={() => dispatch(A.setSelected([]))} />}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUS_ORDER.map((contractStatus) => (
            <Button key={contractStatus} variant="outline" size="sm" aria-pressed={statuses.includes(contractStatus)} onClick={() => dispatch(A.toggleStatus(contractStatus))}
              className={cn('h-[34px] px-4', statuses.includes(contractStatus) && 'border-primary text-primary')}>
              <span className={cn('size-3 rounded-full', STATUS_STYLE[contractStatus].dot)} /> {STATUS_STYLE[contractStatus].label}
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
            sort={{ key: contractListState.sort, order: contractListState.order }}
            onSort={(value) => dispatch(A.toggleSort(value as ContractSortKey))}
            selection={selectable ? { selected, onToggle, onTogglePage, label: (contractListItem) => contractListItem.contract_name } : undefined}
            rowAccent={(contractListItem) => STATUS_STYLE[contractListItem.contract_status]?.edge}
            onRowClick={(contractListItem) => setViewId(contractListItem.id)}
            rowActions={rowActions}
            actionsWidth={rowActions ? 110 : 56}
            actionsHeader={<ColumnChooser columns={columns} visible={contractListState.visibleColumns} locked={CONTRACT_PRIMARY_COLUMN}
              onChange={(values) => dispatch(A.setVisibleColumns(values))} onReorder={(values) => dispatch(A.setColumnOrder(values))} onReset={() => dispatch(A.resetColumns())} />}
          />
        )}
        {total > 0 && <Pagination page={contractListState.page} perPage={contractListState.perPage} total={total} onPage={(page) => dispatch(A.setPage(page))} onPerPage={(perPage) => dispatch(A.setPerPage(perPage))} />}
      </div>

      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Contracts" sections={sections} values={filterValues} onApply={applyFilters} />
      <ContractFormDialog target={formTarget} onClose={() => setFormTarget(null)} />
      <ContractDetailDialog id={viewId} ids={rows.map((row) => row.id)} onNavigate={setViewId} onClose={() => setViewId(null)}
        onEdit={canEdit ? (id) => { setViewId(null); setFormTarget(id); } : undefined}
        onDelete={canDelete ? (contractDetail) => setConfirm({ ids: [contractDetail.id], name: contractDetail.contract_name }) : undefined} />
      <ActionDialog open={!!confirm} busy={mutations.remove.isPending} onOpenChange={(open) => !open && setConfirm(null)} onConfirm={runDelete} confirmLabel="Delete"
        message={confirm && `Do you want to delete ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} contracts`}? This cannot be undone.`} />
    </div>
  );
}
