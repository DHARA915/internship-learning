import { useState } from 'react';
import { useListValue } from '@/hooks/store/useListValue';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useLeaveBalances } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pagination } from '@/components/common/Pagination';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { QuickFilters } from '@/components/common/QuickFilters';
import { ListPage } from '@/components/common/ListPage';
import { LEAVE_LIVE } from '../../../shared/leave.format';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { BalanceLedger } from '../components/BalanceLedger';
import { BALANCE_COLUMNS, BALANCE_EMPLOYEE_COLUMN, BALANCE_TYPE_COLUMN, balanceFilterSections, leaveTypeQuickFilters } from '../constants/balance.columns';
import { useBalanceListState } from '../hooks/useBalanceListState';
import type { LeaveBalance } from '../types/leaveBalance.types';

type BalanceView = 'own' | 'team';
const TAB_LABEL: Record<BalanceView, string> = { own: 'My Balance', team: 'Team Balance' };

/**
 * Leave → Leave Balance: how many days of each leave type are left. Everyone sees their own; a reporting manager gets a second tab with their team's,
 * and HR and admin see everyone's. The rows are read-only here: HR gives and changes leave in Assigned Leave. A row opens the balance's history.
 */
export default function LeaveBalancePage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.leave.all);
  const { can, scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: your own profile works like this page's My Balance; someone else's shows only that employee (when your scope reaches them).
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const scope = scopeOf(P.leaveBalance.view);
  const views: BalanceView[] = pinned !== undefined
    ? (reaches(P.leaveBalance.view, pinned) ? ['team'] : [])
    : [...(can(P.leaveBalance.view) && employeeId !== null ? ['own' as const] : []), ...(!embedded && scope !== null && scope !== 'own' ? ['team' as const] : [])];
  const listKey = embedded ? `leave.leave-balance.profile.${profileOf}` : 'leave.leave-balance';
  const [chosenView, setChosenView] = useListValue<BalanceView>(listKey, 'tab', 'own');
  const view: BalanceView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const team = view === 'team';
  // A list of people (the Team Balance tab) names the employee in each row; one employee's balances (my own, or a profile's) do not.
  const peopleList = team && pinned === undefined;

  const state = useBalanceListState(`${listKey}.${view}`, view, view);
  const [viewing, setViewing] = useState<number | null>(null);
  const list = useLeaveBalances({ ...state.params, employee_id: pinned }, views.length > 0);
  const leaveTypes = useLeaveTypes({}, can(P.leaveType.view));
  const sections = balanceFilterSections(leaveTypes.data, peopleList);
  const chips = describeFilters(sections, state.filters);
  const rows = list.data?.data ?? [];

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<LeaveBalance>
      live={LEAVE_LIVE} columnsKey={`leave.leave-balance.${view}`}
      title="Leave Balance" embedded={embedded} searchText={state.searchText} onSearch={peopleList ? state.setSearchText : undefined} onOpenFilter={() => state.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => state.setFilters((previous) => ({ ...previous, [key]: undefined }))} onClearFilters={() => { state.setFilters({}); state.setSearchText(''); }}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={peopleList ? BALANCE_EMPLOYEE_COLUMN : BALANCE_TYPE_COLUMN} columns={peopleList ? [BALANCE_TYPE_COLUMN, ...BALANCE_COLUMNS] : BALANCE_COLUMNS}
      quickFilters={peopleList && <QuickFilters label="Leave types" items={leaveTypeQuickFilters(leaveTypes.data)} values={state.filters} onToggle={state.toggleFilter} />}
      emptyTitle={peopleList ? 'No leave balances found for your team' : pinned !== undefined ? 'This employee has no leave balance yet' : 'You have no leave balance yet'} onRowClick={(row) => setViewing(row.id)}
      tabs={views.length > 1 && !embedded && (
        <Tabs value={view} onValueChange={(tabValue) => setChosenView(tabValue as BalanceView)} className="mb-3">
          <TabsList look="sub" aria-label="Leave balance view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      pagination={(list.data?.total ?? 0) > 0 && <Pagination page={state.page} perPage={state.perPage} total={list.data?.total ?? 0} onPage={state.setPage} onPerPage={state.setPerPage} />}
    >
      <FilterDrawer open={state.filterOpen} onOpenChange={state.setFilterOpen} title="Filter Leave Balance" sections={sections} values={state.filters} onApply={(values) => { state.setFilters(values); state.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={peopleList ? `${viewed.employee.name} · ${viewed.leave_type.name}` : viewed.leave_type.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([peopleList ? BALANCE_EMPLOYEE_COLUMN : undefined, ...(peopleList ? [BALANCE_TYPE_COLUMN, ...BALANCE_COLUMNS] : BALANCE_COLUMNS)], viewed)}>
          <BalanceLedger balanceId={viewed.id} />
        </RecordDetailDialog>
      )}
    </ListPage>
  );
}
