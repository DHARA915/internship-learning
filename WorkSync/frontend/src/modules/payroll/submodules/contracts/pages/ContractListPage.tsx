import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Download, Settings, SquarePen, Trash2 } from 'lucide-react';
import { BreakupPanel } from '../../../shared/BreakupPanel';
import { PageLoader } from '@/components/common/PageLoader';
import { useCtcPreview, useSalaryStructure } from '@/hooks/queries/payroll/useSalaryStructures';
import { StructureComponentsList } from '../../configuration/components/StructureComponentsList';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { useListValue } from '@/hooks/store/useListValue';
import { useFirstPageOnChange, useOnListChange } from '@/hooks/common/useListFilters';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { fetchContractIds, useContract, useContractMutations, useContracts } from '@/hooks/queries/payroll/useContracts';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/common/Pagination';
import { SelectionBar } from '@/components/common/SelectionBar';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters, type QuickFilter } from '@/components/common/QuickFilters';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { CONTRACT_LIST_KEY, CONTRACT_PRIMARY_COLUMN, DEFAULT_CONTRACT_COLUMNS, DEFAULT_CONTRACT_FILTERS, contractColumns } from '../constants/columns';
import { contractFilterSections } from '../constants/filters';
import { STATUS_ORDER, STATUS_STYLE, isEnded, statusChangeMessage } from '../constants/contract.status';
import { contractService } from '../services/contract.service';
import { ContractFormDialog } from '../components/ContractFormDialog';
import { ContractIntro, type ContractTab } from '../components/ContractIntro';
import { contractFacts, contractHeading } from '../constants/contract.detail';
import type { ContractFilters, ContractListItem, ContractSortKey, ContractStatus } from '../types/contract.types';

type Confirm = { ids: number[]; name?: string } | null;
type ContractView = 'own' | 'team';
const VIEW_LABEL: Record<ContractView, string> = { team: 'All Contracts', own: 'My Contract' };
type Saved = { filters: ContractFilters; search: string };

/** /payroll/view-contract — Horilla "Contracts": search, filter drawer, status legend, inline status, create / edit / view / delete, export. */
export default function ContractListPage() {
  // Search, filters, page, sort, selection and columns are kept in the Redux `lists` slice (see useListValue), so they are still there after a contract is opened and closed.
  const { can, scopeOf, employeeId } = usePermission();
  // HR (a scope that reaches other people) is also an employee: All Contracts (everyone else's) and My Contract (their own: view only, nothing to change).
  const scope = scopeOf(P.contract.view);
  const views: ContractView[] = employeeId !== null && scope !== null && scope !== 'own' ? ['team', 'own'] : [];
  const [chosenView, setChosenView] = useListValue<ContractView>(CONTRACT_LIST_KEY, 'tab', 'team');
  const view: ContractView | undefined = views.length ? (views.includes(chosenView) ? chosenView : views[0]) : undefined;
  const mine = view === 'own';
  const listKey = view ? `${CONTRACT_LIST_KEY}.${view}` : CONTRACT_LIST_KEY;
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useListValue<ContractFilters>(listKey, 'filters', mine ? {} : DEFAULT_CONTRACT_FILTERS);
  const [page, setPage] = useListValue<number>(listKey, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(listKey, 'perPage', DEFAULT_PAGE_SIZE);
  const [sort, setSort] = useListValue<ContractSortKey>(listKey, 'sort', 'contract_start_date');
  const [order, setOrder] = useListValue<'asc' | 'desc'>(listKey, 'order', 'desc');
  const [selectedIds, setSelectedIds] = useListValue<number[]>(CONTRACT_LIST_KEY, 'selected', []);
  const [visibleColumns, setVisibleColumns] = useListValue<string[]>(CONTRACT_LIST_KEY, 'visibleColumns', DEFAULT_CONTRACT_COLUMNS);
  const [columnOrder, setColumnOrder] = useListValue<string[]>(CONTRACT_LIST_KEY, 'columnOrder', []);
  useFirstPageOnChange(setPage, JSON.stringify([filters, search, perPage]));
  useOnListChange(JSON.stringify([filters, search, view]), () => setSelectedIds([])); // a new search or filter starts a new selection
  const toggleSort = (key: ContractSortKey) => { setOrder(sort === key && order === 'asc' ? 'desc' : 'asc'); setSort(key); };
  useEffect(() => {
    // A saved filter ("Save") replaces the default Draft + Active view when the page opens.
    const saved = storage.get<Saved | null>(STORAGE_KEYS.contractSavedFilter, null);
    const untouched = !searchText && JSON.stringify(filters) === JSON.stringify(DEFAULT_CONTRACT_FILTERS);
    if (saved && untouched && view !== 'own') { setFilters(saved.filters); if (saved.search) setSearchText(saved.search); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const params = useMemo(() => ({ page, per_page: perPage, sort, order, search: search || undefined, ...filters, view }),
    [page, perPage, sort, order, search, filters, view]);
  const list = useContracts(params);
  const { data: lookups } = useScopedLookups(P.contract.view);
  const mutations = useContractMutations();
  // What each row offers comes from the server (`can`): the permission, the HR ladder, not your own contract, not an ended one. My Contract offers nothing to change.
  const canEdit = can(P.contract.edit) && !mine;
  const canDelete = can(P.contract.delete) && !mine;
  const canExport = can(P.contract.export) && !mine;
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
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  const sections = useMemo(() => contractFilterSections(lookups), [lookups]);
  const filterValues: FilterValues = useMemo(() => ({ ...filters, search: searchText || undefined }), [filters, searchText]);
  const chips = describeFilters(sections, filterValues);
  const applyFilters = (currentFilterValues: FilterValues) => {
    const { search: name = '', ...rest } = currentFilterValues;
    setFilters(rest as ContractFilters);
    setSearchText(name);
    setFilterOpen(false);
  };
  const removeFilter = (key: string) => (key === 'search' ? setSearchText('') : setFilters((previous) => Object.fromEntries(Object.entries(previous).filter(([filterKey]) => filterKey !== key)) as ContractFilters));
  const clearAll = () => { applyFilters({}); storage.remove(STORAGE_KEYS.contractSavedFilter); };
  const saveFilter = () => {
    storage.set(STORAGE_KEYS.contractSavedFilter, { filters, search: searchText } satisfies Saved);
    toast.success('Filter saved. It will be applied next time you open Contracts.');
  };
  // The chips are quick filters: one status at a time (the Filter drawer can still combine several, and then no chip is active).
  const statusChips: QuickFilter[] = STATUS_ORDER.map((contractStatus) => ({ key: 'contract_status', value: contractStatus, label: STATUS_STYLE[contractStatus].label, dot: STATUS_STYLE[contractStatus].dot }));
  const toggleStatus = (_key: string, value: string) => setFilters({ ...filters, contract_status: filters.contract_status === value ? undefined : value });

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
  const columns = useMemo(() => orderColumns(contractColumns(canEdit ? changeStatus : undefined), columnOrder), [canEdit, changeStatus, columnOrder]);
  const shownColumns = columns.filter((column) => visibleColumns.includes(column.key));

  const onToggle = useCallback((id: number) => setSelectedIds((previous) => (previous.includes(id) ? previous.filter((selectedId) => selectedId !== id) : [...previous, id])), [setSelectedIds]);
  const onTogglePage = () => {
    const ids = rows.map((row) => row.id);
    const all = ids.every((id) => selected.has(id));
    setSelectedIds(all ? selectedIds.filter((id) => !ids.includes(id)) : [...new Set([...selectedIds, ...ids])]);
  };
  const selectAll = async () => {
    try { setSelectedIds(await fetchContractIds(params)); } catch (error) { toast.error((error as Error).message); }
  };

  const runDelete = () => {
    if (!confirm) return;
    const { ids } = confirm;
    mutations.remove.mutate(ids, {
      onSuccess: (count) => {
        toast.success(count > 1 ? `${count} contracts deleted successfully.` : 'Contract deleted successfully.');
        setSelectedIds(selectedIds.filter((id) => !ids.includes(id)));
        if (viewId && ids.includes(viewId)) setViewId(null);
        setConfirm(null);
      },
      onError: (error) => { toast.error(error.message); setConfirm(null); },
    });
  };

  const rowActions = (canEdit || canDelete) ? (contractListItem: ContractListItem) => (
    <>
      {canEdit && (contractListItem.can.edit
        ? <RowActionButton label={`Edit ${contractListItem.contract_name}`} onClick={() => setFormTarget(contractListItem.id)}><SquarePen /></RowActionButton>
        : <RowActionSpacer />)}
      {contractListItem.can.delete && <RowActionButton tone="danger" label={`Delete ${contractListItem.contract_name}`} onClick={() => setConfirm({ ids: [contractListItem.id], name: contractListItem.contract_name })}><Trash2 /></RowActionButton>}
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
              <DropdownMenuItem onSelect={() => contractService.exportCsv(params, selectedIds)}>
                <Download className="size-4" /> {selectedIds.length ? `Export (${selectedIds.length})` : 'Export'}
              </DropdownMenuItem>
            )}
            {canExport && canDelete && <DropdownMenuSeparator />}
            {canDelete && (
              <DropdownMenuItem tone="danger" disabled={!selectedIds.length} onSelect={() => setConfirm({ ids: selectedIds })}>
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      createLabel="Create" onCreate={can(P.contract.create) && !mine ? () => setFormTarget('new') : undefined}
      quickFilters={<QuickFilters label="Status" items={statusChips} values={{ contract_status: filters.contract_status }} onToggle={toggleStatus} />}
      selectionBar={selectable && <SelectionBar total={total} selected={selectedIds.length} onSelectAll={() => void selectAll()} onClear={() => setSelectedIds([])} />}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={CONTRACT_PRIMARY_COLUMN} columns={shownColumns} emptyTitle="No contracts found"
      sort={{ key: sort, order: order }} onSort={(value) => toggleSort(value as ContractSortKey)}
      selection={selectable ? { selected, onToggle, onTogglePage, label: (contractListItem) => contractListItem.contract_name } : undefined}
      rowAccent={(contractListItem) => STATUS_STYLE[contractListItem.contract_status]?.edge} onRowClick={(contractListItem) => setViewId(contractListItem.id)}
      rowActions={rowActions} actionsWidth={rowActions ? 110 : 56}
      actionsHeader={<ColumnChooser columns={columns} visible={visibleColumns} locked={CONTRACT_PRIMARY_COLUMN}
        onChange={(values) => setVisibleColumns(values)} onReorder={(values) => setColumnOrder(values)} onReset={() => { setVisibleColumns(DEFAULT_CONTRACT_COLUMNS); setColumnOrder([]); }} />}
      tabs={views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosenView(tabValue as ContractView)} className="mb-3">
          <TabsList look="sub" aria-label="Contracts view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{VIEW_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      pagination={total > 0 && <Pagination page={page} perPage={perPage} total={total} onPage={setPage} onPerPage={setPerPage} />}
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
            viewedData.can.edit && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => { setViewId(null); setFormTarget(viewedData.id); } },
            viewedData.can.delete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => setConfirm({ ids: [viewedData.id], name: viewedData.contract_name }) },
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
