import { useMemo, useState } from 'react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { CalendarCheck, CalendarClock, CalendarDays, FileClock, UserX, Wallet } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLeaveDashboard } from '@/hooks/queries/leave/useLeaveDashboard';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartCard, chartColor, DashboardHeader, DonutChart, HorizontalBarChart, ListCard, SeriesChart, StatCard } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDate } from '@/utils/date';
import { LeaveList } from '../components/LeaveList';

type View = 'own' | 'team';
const TAB_LABEL: Record<View, string> = { own: 'My Leave', team: 'Team Leave' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * /leave/dashboard (Horilla "Leave Dashboard"): my own balance, upcoming leave and holidays; for managers and HR the team's (or everyone's) leave today,
 * what starts soon, what waits for a decision and the year's leave by month and type. Employees see only their own; Super Admin only the company's.
 */
export default function LeaveDashboardPage() {
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.leave.all);
  useDocumentTitle('Leave Dashboard');
  const { scopeOf, employeeId } = usePermission();
  const mayTeam = ![null, 'own'].includes(scopeOf(P.leaveDashboard.view));
  const mayOwn = employeeId !== null;
  const views: View[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosen, setChosen] = useState<View>(views[0] ?? 'own');
  const view: View = views.includes(chosen) ? chosen : (views[0] ?? 'own');
  const { data, isPending, isError, error, refetch } = useLeaveDashboard(view);

  const byMonth = useMemo(() => MONTHS.map((month, index) => ({ month, days: data?.year.by_month.find((entry) => entry.month === index + 1)?.days ?? 0 })), [data]);
  const byType = useMemo(() => (data?.year.by_type ?? []).map((entry) => ({ name: entry.name, value: entry.days })), [data]);

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isPending || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />;
  const team = data.view === 'team';
  const available = data.balances.reduce((sum, balance) => sum + balance.available_days, 0);

  return (
    <div>
      <DashboardHeader title="Leave Dashboard" subtitle={`Today ${formatDate(data.today)}`} />
      {views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosen(tabValue as View)} className="mb-4">
          <TabsList look="sub" aria-label="Dashboard view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {team ? (
          <>
            <StatCard label="On Leave Today" value={`${data.on_leave_today.count} / ${data.headcount}`} icon={UserX} tone="amber" hint="Approved leave covering today" />
            <StatCard label="Starting This Week" value={data.starting_this_week} icon={CalendarClock} tone="blue" hint="Approved, in the next 7 days" />
            <StatCard label="Waiting for a Decision" value={data.waiting_requests} icon={FileClock} tone="purple" hint="Leave requests to decide" to="/leave/leave-requests" />
            <StatCard label="Days Taken This Year" value={data.year.days_taken} icon={CalendarCheck} tone="green" hint={`Approved, ${data.year.year}`} />
          </>
        ) : (
          <>
            <StatCard label="Available Days" value={available} icon={Wallet} tone="green" hint="Across your leave types" to="/leave/leave-balance" />
            <StatCard label="Days Taken This Year" value={data.year.days_taken} icon={CalendarCheck} tone="blue" hint={`Approved, ${data.year.year}`} />
            <StatCard label="Waiting for Approval" value={data.waiting_requests} icon={FileClock} tone="purple" hint="Your requests not yet decided" to="/leave/my-leave-requests" />
            <StatCard label="Coming Up" value={data.upcoming.length} icon={CalendarClock} tone="amber" hint="Approved leave in the next 30 days" />
          </>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title={team ? 'Leave by month' : 'My leave by month'} subtitle={`Approved days, by the month the leave starts · ${data.year.year}`}>
            <SeriesChart data={byMonth} xKey="month" type="bar" series={[{ key: 'days', label: 'Days', color: chartColor(3) }]} emptyText="No approved leave this year" />
          </ChartCard>
        </div>
        <ChartCard title="Leave by type" subtitle={`Approved days · ${data.year.year}`}>
          <DonutChart data={byType} totalLabel="Days" emptyText="No approved leave this year" />
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {team ? (
          <ListCard title="On Leave Today" subtitle="Approved leave covering today" count={data.on_leave_today.count} isEmpty={data.on_leave_today.people.length === 0} empty="Nobody is on leave today">
            <LeaveList leaves={data.on_leave_today.people} showName />
          </ListCard>
        ) : (
          <ChartCard title="My Balance" subtitle="Days still available, by leave type">
            <HorizontalBarChart data={data.balances.map((balance) => ({ name: balance.leave_type, value: balance.available_days }))} emptyText="No leave days assigned yet" />
          </ChartCard>
        )}
        <ListCard title="Upcoming Leave" subtitle="Approved, next 30 days" count={data.upcoming.length} to={team ? '/leave/leave-requests?status=approved' : '/leave/my-leave-requests'} isEmpty={data.upcoming.length === 0} empty="No leave coming up">
          <LeaveList leaves={data.upcoming} showName={team} />
        </ListCard>
        <ListCard title="Upcoming Holidays" subtitle="Company holidays" to="/leave/holidays" isEmpty={data.holidays.length === 0} empty="No holidays coming up">
          <ul className="divide-y divide-border px-5 pb-3 text-sm">
            {data.holidays.map((holiday) => (
              <li key={`${holiday.name}-${holiday.start_date}`} className="flex items-center justify-between gap-3 py-2">
                <span className="flex min-w-0 items-center gap-2"><CalendarDays className="size-4 shrink-0 text-text-soft" /><span className="truncate font-medium">{holiday.name}</span></span>
                <span className="shrink-0 text-xs text-text-soft">{holiday.start_date === holiday.end_date ? formatDate(holiday.start_date) : `${formatDate(holiday.start_date)} – ${formatDate(holiday.end_date)}`}</span>
              </li>
            ))}
          </ul>
        </ListCard>
      </div>
    </div>
  );
}
