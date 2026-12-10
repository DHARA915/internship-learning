import { useState } from 'react';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useLeaveBalances } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pagination } from '@/components/common/Pagination';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { QuickFilters } from '@/components/common/QuickFilters';
import { LeaveConfigPage } from '../../../shared/LeaveConfigPage';
import { LeaveDetailDialog } from '../../../shared/LeaveDetailDialog';
import { BalanceLedger } from '../../../shared/BalanceLedger';
import { BALANCE_COLUMNS, BALANCE_EMPLOYEE_COLUMN, BALANCE_TYPE_COLUMN, balanceFilterSections, leaveTypeQuickFilters } from '../../../shared/balance.columns';
import { useBalanceListState } from '../../../shared/useBalanceListState';
import type { LeaveBalance } from '../../../shared/leave.types';

type BalanceView = 'own' | 'team';
const TAB_LABEL: Record<BalanceView, string> = { own: 'My Balance', team: 'Team Balance' };

/**
 * Leave → Leave Balance: how many days of each leave type are left. Everyone sees their own; a reporting manager gets a second tab with their team's,
 * and HR and admin see everyone's. The rows are read-only here: HR gives and changes leave in Assigned Leave. A row opens the balance's history.
 */
export default function LeaveBalancePage() {
  const { can, scopeOf, employeeId } = usePermission();
  const scope = scopeOf(P.leaveBalance.view);
  const views: BalanceView[] = [...(can(P.leaveBalance.view) && employeeId !== null ? ['own' as const] : []), ...(scope !== null && scope !== 'own' ? ['team' as const] : [])];
  const [chosenView, setChosenView] = useState<BalanceView>('own');
  const view: BalanceView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const team = view === 'team';

  const state = useBalanceListState(view, view);
  const [viewing, setViewing] = useState<number | null>(null);
  const list = useLeaveBalances(state.params, views.length > 0);
  const leaveTypes = useLeaveTypes({}, can(P.leaveType.view));
  const sections = balanceFilterSections(leaveTypes.data, team);
  const chips = describeFilters(sections, state.filters);
  const rows = list.data?.data ?? [];

  return (
    <LeaveConfigPage<LeaveBalance>
      title="Leave Balance" searchText={state.searchText} onSearch={team ? state.setSearchText : undefined} onOpenFilter={() => state.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => state.setFilters((previous) => ({ ...previous, [key]: undefined }))} onClearFilters={() => { state.setFilters({}); state.setSearchText(''); }}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={team ? BALANCE_EMPLOYEE_COLUMN : BALANCE_TYPE_COLUMN} columns={team ? [BALANCE_TYPE_COLUMN, ...BALANCE_COLUMNS] : BALANCE_COLUMNS}
      quickFilters={team && <QuickFilters label="Leave types" items={leaveTypeQuickFilters(leaveTypes.data)} values={state.filters} onToggle={state.toggleFilter} />}
      emptyTitle={team ? 'No leave balances found for your team' : 'You have no leave balance yet'} onRowClick={(row) => setViewing(row.id)}
      tabs={views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosenView(tabValue as BalanceView)} className="mb-3">
          <TabsList look="sub" aria-label="Leave balance view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      pagination={(list.data?.total ?? 0) > 0 && <Pagination page={state.page} perPage={state.perPage} total={list.data?.total ?? 0} onPage={state.setPage} onPerPage={state.setPerPage} />}
    >
      <FilterDrawer open={state.filterOpen} onOpenChange={state.setFilterOpen} title="Filter Leave Balance" sections={sections} values={state.filters} onApply={(values) => { state.setFilters(values); state.setFilterOpen(false); }} />
      <LeaveDetailDialog<LeaveBalance>
        rows={rows} currentId={viewing} onNavigate={setViewing} onClose={() => setViewing(null)} columns={team ? [BALANCE_TYPE_COLUMN, ...BALANCE_COLUMNS] : BALANCE_COLUMNS} primaryColumn={team ? BALANCE_EMPLOYEE_COLUMN : undefined}
        title={(row) => (team ? `${row.employee.name} · ${row.leave_type.name}` : row.leave_type.name)} extra={(row) => <BalanceLedger balanceId={row.id} />}
      />
    </LeaveConfigPage>
  );
}
