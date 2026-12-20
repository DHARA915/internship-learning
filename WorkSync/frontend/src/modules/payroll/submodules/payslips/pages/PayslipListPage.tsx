import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Banknote, Check, Download, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { usePayslipMutations, usePayslips } from '@/hooks/queries/payroll/usePayslips';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { paths } from '@/routes/paths';
import { plural } from '@/utils/plural';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { SelectionBar } from '@/components/common/SelectionBar';
import { MarkPaidDialog } from '../components/MarkPaidDialog';
import { PAYSLIP_STATUS, PAYSLIP_STATUS_CHIPS } from '../constants/payslip.status';
import { PAYSLIP_COLUMNS, PAYSLIP_PRIMARY_COLUMN, payslipFilterSections } from '../constants/payslip.columns';
import { payslipService } from '../services/payslip.service';
import type { BulkResult, Payslip } from '../types/payslip.types';
import { useListValue } from '@/hooks/store/useListValue';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';

const LIST_KEY = 'payroll.payslips';
type PayslipView = 'own' | 'team';
const VIEW_LABEL: Record<PayslipView, string> = { team: 'All Payslips', own: 'My Payslips' };

type Confirm = { kind: 'confirm' | 'delete'; rows: Payslip[] } | null;
const PAYROLL_LIVE = { topic: LIVE_TOPICS.payroll, queryKey: queryKeys.payroll.all } as const;

/**
 * Payroll → Payslips (Horilla "Payslips"): the pay statements of finished months. HR sees everyone's and makes them (Generate), the HR manager and Admin confirm and
 * pay them; an employee sees only their own once they are confirmed. Clicking a row opens the payslip page.
 */
export default function PayslipListPage() {
  const navigate = useNavigate();
  const { can, scopeOf, employeeId } = usePermission();
  // HR (a scope that reaches other people) is also an employee: All Payslips (everyone else's) and My Payslips (their own, confirmed and paid only, nothing to change).
  const scope = scopeOf(P.payslip.view);
  const views: PayslipView[] = employeeId !== null && scope !== null && scope !== 'own' ? ['team', 'own'] : [];
  const [chosenView, setChosenView] = useListValue<PayslipView>(LIST_KEY, 'tab', 'team');
  const view: PayslipView | undefined = views.length ? (views.includes(chosenView) ? chosenView : views[0]) : undefined;
  const listKey = view ? `${LIST_KEY}.${view}` : LIST_KEY;
  // Your own pay (an employee's list, or My Payslips) never has a draft: nobody sees a payslip of theirs before it is confirmed.
  const ownPay = scope === 'own' || view === 'own';
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(listKey, search);
  const { filters } = list;
  const [sort, setSort] = useListValue<{ key: string; order: 'asc' | 'desc' }>(listKey, 'sort', { key: 'period_start', order: 'desc' });
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [paying, setPaying] = useState<number[] | null>(null);
  const mutations = usePayslipMutations();

  const payslips = usePayslips({
    search: search || undefined, status: filters.status || undefined, month: filters.month || undefined, employee_id: filters.employee_id ? Number(filters.employee_id) : undefined,
    view, page: list.page, per_page: list.perPage, sort: sort.key, order: sort.order,
  }, can(P.payslip.view));
  const { data: lookups } = useScopedLookups(can(P.payslip.create) ? P.payslip.create : undefined);
  const sections = payslipFilterSections(ownPay ? [] : lookups?.employees);
  const chips = describeFilters(sections, filters);
  const rows = payslips.data?.data ?? [];
  const selection = useRowSelection(rows, (row) => row.can.confirm || row.can.pay || row.can.delete);
  const slots = { download: rows.some((row) => row.can.download), confirm: rows.some((row) => row.can.confirm), pay: rows.some((row) => row.can.pay), delete: rows.some((row) => row.can.delete) };
  const canDecide = slots.confirm || slots.pay || slots.delete;

  const fail = (error: Error) => toast.error(error.message);
  const report = (what: string) => (result: BulkResult) => {
    if (result.done) toast.success(`${plural(result.done, 'payslip')} ${what}.`);
    if (result.skipped.length) toast.warning(`${plural(result.skipped.length, 'payslip')} left alone. ${result.skipped[0]}`);
    selection.clear();
  };
  const run = () => {
    if (!confirm) return;
    const ids = confirm.rows.map((row) => row.id);
    const done = { onError: fail, onSettled: () => setConfirm(null) };
    if (confirm.kind === 'confirm') mutations.confirm.mutate(ids, { ...done, onSuccess: report('confirmed') });
    else mutations.remove.mutate(ids, { ...done, onSuccess: report('deleted') });
  };
  const busy = mutations.confirm.isPending || mutations.remove.isPending;
  const askText = () => {
    if (!confirm) return '';
    const [first] = confirm.rows;
    const subject = confirm.rows.length === 1 ? `${first?.employee_name}'s payslip` : `these ${confirm.rows.length} payslips`;
    return confirm.kind === 'confirm' ? `Are you sure you want to confirm ${subject}? Once confirmed, the employee can see it.` : `Are you sure you want to delete ${subject}? This cannot be undone.`;
  };

  return (
    <ListPage<Payslip>
      live={PAYROLL_LIVE} columnsKey="payroll.payslips" hiddenColumns={['period', 'department', 'loss_of_pay', 'wage_type']}
      title="Payslips" searchText={searchText} onSearch={(text) => { setSearchText(text); selection.clear(); }} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={list.removeFilter} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Generate" onCreate={can(P.payslip.create) && view !== 'own' ? () => navigate(paths.payroll.generatePayslips()) : undefined}
      rows={rows} loading={payslips.isPending} error={payslips.isError ? (payslips.error as Error) : null} onRetry={() => void payslips.refetch()}
      primaryColumn={PAYSLIP_PRIMARY_COLUMN} columns={PAYSLIP_COLUMNS} rowAccent={(row) => PAYSLIP_STATUS[row.status].edge}
      sort={sort} onSort={(key) => setSort((previous) => ({ key, order: previous.key === key && previous.order === 'asc' ? 'desc' : 'asc' }))}
      emptyTitle={ownPay ? 'No payslips yet. They appear here once HR has confirmed them.' : can(P.payslip.create) ? 'No payslips found. Use Generate to make the payslips of a finished month.' : 'No payslips yet. They appear here once HR has confirmed them.'}
      onRowClick={(row) => navigate(paths.payroll.payslip(row.id))}
      quickFilters={<QuickFilters label="Status" items={ownPay ? PAYSLIP_STATUS_CHIPS.filter((chip) => chip.value !== 'draft') : PAYSLIP_STATUS_CHIPS} values={filters} onToggle={(key, value) => { list.toggleFilter(key, value); selection.clear(); }} />}
      toolbar={canDecide && (
        <BulkActionsMenu actions={[
          slots.confirm && { label: 'Confirm Selected', icon: <Check className="size-4" />, disabled: !selection.picked.length, onSelect: () => setConfirm({ kind: 'confirm', rows: selection.pickedRows }) },
          slots.pay && { label: 'Mark Paid Selected', icon: <Banknote className="size-4" />, disabled: !selection.picked.length, onSelect: () => setPaying(selection.picked) },
          slots.delete && { label: 'Delete Selected', icon: <Trash2 className="size-4" />, tone: 'danger', disabled: !selection.picked.length, onSelect: () => setConfirm({ kind: 'delete', rows: selection.pickedRows }) },
        ]} />
      )}
      selectionBar={canDecide && <SelectionBar total={selection.ids.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear} />}
      selection={canDecide ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row) => row.employee_name } : undefined}
      actionsWidth={20 + Object.values(slots).filter(Boolean).length * 32}
      rowActions={Object.values(slots).some(Boolean) ? (row) => (
        <>
          {slots.download && (row.can.download ? <RowActionButton label={`Download ${row.employee_name}'s payslip`} onClick={() => void payslipService.downloadPdf(row.id).catch(fail)}><Download /></RowActionButton> : <RowActionSpacer />)}
          {slots.confirm && (row.can.confirm ? <RowActionButton tone="success" label={`Confirm ${row.employee_name}'s payslip`} onClick={() => setConfirm({ kind: 'confirm', rows: [row] })}><Check /></RowActionButton> : <RowActionSpacer />)}
          {slots.pay && (row.can.pay ? <RowActionButton label={`Mark ${row.employee_name}'s payslip as paid`} onClick={() => setPaying([row.id])}><Banknote /></RowActionButton> : <RowActionSpacer />)}
          {slots.delete && (row.can.delete ? <RowActionButton tone="danger" label={`Delete ${row.employee_name}'s payslip`} onClick={() => setConfirm({ kind: 'delete', rows: [row] })}><Trash2 /></RowActionButton> : <RowActionSpacer />)}
        </>
      ) : undefined}
      tabs={views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as PayslipView); selection.clear(); }} className="mb-3">
          <TabsList look="sub" aria-label="Payslips view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{VIEW_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      pagination={(payslips.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={payslips.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Payslips" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); selection.clear(); }} />
      <ActionDialog open={!!confirm} message={askText()} confirmLabel={confirm?.kind === 'delete' ? 'Delete' : 'Yes, Confirm'} tone={confirm?.kind === 'delete' ? 'danger' : undefined} busy={busy}
        onConfirm={run} onOpenChange={(open) => !open && setConfirm(null)} />
      <MarkPaidDialog ids={paying} onClose={() => setPaying(null)} onDone={(result) => { report('marked as paid')(result); }} />
    </ListPage>
  );
}
