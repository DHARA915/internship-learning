import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Download, Settings, SquarePen, Trash2 } from 'lucide-react';
import { BreakupPanel } from '../../../shared/BreakupPanel';
import { PageLoader } from '@/components/common/PageLoader';
import { useCtcPreview, useSalaryStructure } from '@/hooks/queries/payroll/useSalaryStructures';
import { StructureComponentsList } from '../../configuration/components/StructureComponentsList';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { fetchContractIds, useContract, useContractMutations, useContracts } from '@/hooks/queries/payroll/useContracts';
import { contractListActions as A, DEFAULT_CONTRACT_FILTERS } from '@/store/slices/payroll/contractList.slice';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/common/Pagination';
import { SelectionBar } from '@/components/common/SelectionBar';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { CONTRACT_PRIMARY_COLUMN, contractColumns } from '../constants/columns';
import { contractFilterSections } from '../constants/filters';
import { STATUS_ORDER, STATUS_STYLE, isEnded, statusChangeMessage } from '../constants/contract.status';
import { contractService } from '../services/contract.service';
import { ContractFormDialog } from '../components/ContractFormDialog';
import { ContractIntro, type ContractTab } from '../components/ContractIntro';
import { contractFacts, contractHeading } from '../constants/contract.detail';
import type { ContractFilters, ContractListItem, ContractSortKey, ContractStatus } from '../types/contract.types';

type Confirm = { ids: number[]; name?: string } | null;
type Saved = { filters: ContractFilters; search: string };

/** /payroll/view-contract — Horilla "Contracts": search, filter drawer, status legend, inline status, create / edit / view / delete, export. */
export default function ContractListPage() {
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
  const canChange = (key: string, contractListItem: { employee_id: number }) => can(key) && (isSuperAdmin || !isSelf(contractListItem.employee_id));
  const canEdit = can(P.contract.edit);
  const canDelete = can(P.contract.delete);
  const canExport = can(P.contract.export);
  const [filterOpen, setFilterOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [formTarget, setFormTarget] = useState<number | 'new' | null>(null);
  const [viewId, setViewId] = useState<number | null>(null);
  const [viewTab, setViewTab] = useState<ContractTab>('terms');
  const viewed = useContract(viewId ?? undefined);
  const viewedData = viewed.data;
  // The Components tab shows what the contract's salary structure adds to and takes from its wage on every payslip.
  const structure = useSalaryStructure(viewedData?.salary_structure_id ?? null);
  const monthlySplit = useCtcPreview(viewedData && viewedData.wage_type === 'monthly' && viewedData.annual_basic && viewedData.salary_structure_id ? {
    annual_basic: viewedData.annual_basic, structure_id: viewedData.salary_structure_id, employer_contributions: viewedData.employer_contributions,
    start_date: viewedData.contract_start_date, end_date: viewedData.contract_end_date,
  } : null);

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
  // The chips are quick filters: one status at a time (the Filter drawer can still combine several, and then no chip is active).
  const statusChips: QuickFilter[] = STATUS_ORDER.map((contractStatus) => ({ key: 'contract_status', value: contractStatus, label: STATUS_STYLE[contractStatus].label, dot: STATUS_STYLE[contractStatus].dot }));
  const toggleStatus = (_key: string, value: string) => dispatch(A.setFilters({ ...contractListState.filters, contract_status: contractListState.filters.contract_status === value ? undefined : value }));

  // A status change is asked first: it decides whether the contract counts for pay, and an ended one can never be changed again.
  const [statusAsk, setStatusAsk] = useState<{ item: ContractListItem; status: ContractStatus } | null>(null);
  const changeStatus = useCallback((contractListItem: ContractListItem, status: ContractStatus) => setStatusAsk({ item: contractListItem, status }), []);
  const confirmStatus = () => {
    if (!statusAsk) return;
    const { item, status } = statusAsk;
    mutations.setStatus.mutate({ id: item.id, status }, {
      onSuccess: () => { setStatusAsk(null); toast.success(`${item.contract_name} is now ${STATUS_STYLE[status].label}.`); },
      onError: (error) => { setStatusAsk(null); toast.error(error.message); },
    });
  };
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
      {canChange(P.contract.edit, contractListItem) && (isEnded(contractListItem.contract_status)
        ? <RowActionSpacer />
        : <RowActionButton label={`Edit ${contractListItem.contract_name}`} onClick={() => setFormTarget(contractListItem.id)}><SquarePen /></RowActionButton>)}
      {canChange(P.contract.delete, contractListItem) && <RowActionButton tone="danger" label={`Delete ${contractListItem.contract_name}`} onClick={() => setConfirm({ ids: [contractListItem.id], name: contractListItem.contract_name })}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  const selectable = canExport || canDelete;

  return (
    <ListPage<ContractListItem>
      title="Contracts" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => setFilterOpen(true)} filters={chips} onRemoveFilter={removeFilter} onClearFilters={clearAll} onSaveFilter={saveFilter}
      toolbar={selectable && (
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
      createLabel="Create" onCreate={can(P.contract.create) ? () => setFormTarget('new') : undefined}
      quickFilters={<QuickFilters label="Status" items={statusChips} values={{ contract_status: contractListState.filters.contract_status }} onToggle={toggleStatus} />}
      selectionBar={selectable && <SelectionBar total={total} selected={contractListState.selectedIds.length} onSelectAll={() => void selectAll()} onClear={() => dispatch(A.setSelected([]))} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={CONTRACT_PRIMARY_COLUMN} columns={shownColumns} emptyTitle="No contracts found"
      sort={{ key: contractListState.sort, order: contractListState.order }} onSort={(value) => dispatch(A.toggleSort(value as ContractSortKey))}
      selection={selectable ? { selected, onToggle, onTogglePage, label: (contractListItem) => contractListItem.contract_name } : undefined}
      rowAccent={(contractListItem) => STATUS_STYLE[contractListItem.contract_status]?.edge} onRowClick={(contractListItem) => setViewId(contractListItem.id)}
      rowActions={rowActions} actionsWidth={rowActions ? 110 : 56}
      actionsHeader={<ColumnChooser columns={columns} visible={contractListState.visibleColumns} locked={CONTRACT_PRIMARY_COLUMN}
        onChange={(values) => dispatch(A.setVisibleColumns(values))} onReorder={(values) => dispatch(A.setColumnOrder(values))} onReset={() => dispatch(A.resetColumns())} />}
      pagination={total > 0 && <Pagination page={contractListState.page} perPage={contractListState.perPage} total={total} onPage={(page) => dispatch(A.setPage(page))} onPerPage={(perPage) => dispatch(A.setPerPage(perPage))} />}
    >
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title="Filter Contracts" sections={sections} values={filterValues} onApply={applyFilters} />
      <ContractFormDialog target={formTarget} onClose={() => setFormTarget(null)} />
      {viewId !== null && (
        <RecordDetailDialog title={viewedData?.contract_name ?? 'Contract'} size="lg" layout="table" actionsLayout="rowAuto" onClose={() => setViewId(null)}
          nav={{ ids: rows.map((row) => row.id), current: viewId, onNavigate: setViewId }}
          heading={viewedData && contractHeading(viewedData)}
          intro={viewedData && <ContractIntro data={viewedData} tab={viewTab} onTab={setViewTab} componentCount={viewedData.salary_structure_id ? (structure.data?.lines.length ?? null) : 0} />}
          facts={viewedData && viewTab === 'terms' ? contractFacts(viewedData) : undefined}
          // While the next contract loads the previous one stays on screen (no flicker), but its buttons are off so nothing acts on the wrong contract.
          actions={viewedData && (viewed.isPlaceholderData ? [] : [
            canEdit && canChange(P.contract.edit, viewedData) && !isEnded(viewedData.contract_status) && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => { setViewId(null); setFormTarget(viewedData.id); } },
            canDelete && canChange(P.contract.delete, viewedData) && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => setConfirm({ ids: [viewedData.id], name: viewedData.contract_name }) },
          ])}>
          {viewed.isPending ? <PageLoader inline /> : viewed.isError ? <p className="p-6 text-center text-destructive">{(viewed.error as Error).message}</p>
            : viewedData && viewTab === 'components' && (!viewedData.salary_structure_id
              ? <p className="py-10 text-center text-xs text-muted-foreground">This contract has no salary structure, so its payslips have no allowances or deductions. Choose one when editing the contract.</p>
              : structure.isPending ? <PageLoader inline />
                : structure.data && (
                  <div className="grid gap-3 py-4">
                    <p className="text-xs text-text-soft">From the structure “{structure.data.name}”. {viewedData.wage_type === 'monthly' ? 'The monthly pay is worked out like this on every payslip.' : 'Each amount is worked out on the hours pay when a payslip is made.'}</p>
                    {viewedData.wage_type === 'monthly' ? <BreakupPanel breakup={monthlySplit.data} loading={monthlySplit.isFetching} /> : <StructureComponentsList lines={structure.data.lines} />}
                  </div>
                ))}
        </RecordDetailDialog>
      )}
      <ActionDialog open={statusAsk !== null} title="Change contract status?" busy={mutations.setStatus.isPending} tone={statusAsk && isEnded(statusAsk.status) ? 'danger' : undefined}
        confirmLabel={statusAsk ? `Yes, ${STATUS_STYLE[statusAsk.status].label}` : 'OK'} onConfirm={confirmStatus} onOpenChange={(open) => !open && setStatusAsk(null)}
        message={statusAsk ? statusChangeMessage(statusAsk.item.contract_name, statusAsk.status) : ''} />
      <ActionDialog open={!!confirm} busy={mutations.remove.isPending} onOpenChange={(open) => !open && setConfirm(null)} onConfirm={runDelete} confirmLabel="Delete"
        message={confirm && `Do you want to delete ${confirm.name ? `"${confirm.name}"` : `${confirm.ids.length} contracts`}? This cannot be undone.`} />
    </ListPage>
  );
}
