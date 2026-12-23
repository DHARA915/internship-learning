import { useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckSquare, Clock } from 'lucide-react';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useProjectDashboard } from '@/hooks/queries/project/useProjectDashboard';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartCard, chartColor, DashboardHeader, DonutChart, ListCard, SeriesChart, StatCard } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDate } from '@/utils/date';
import { TASK_STATUS } from '../../tasks/constants/task.status';
import { OverdueTasksList, UpcomingMilestonesList } from '../components/DashboardRows';

type View = 'own' | 'team';
const TAB_LABEL: Record<View, string> = { own: 'My Dashboard', team: 'Team Dashboard' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * /project/dashboard: own work (tasks assigned to the viewer, hours they logged, their own projects and milestones); a project manager
 * also gets a Team Dashboard tab, every project they manage; the Super Admin sees the whole company, with no tab (the server ignores it).
 */
export default function ProjectDashboardPage() {
  useLiveRefresh(LIVE_TOPICS.project, queryKeys.project.all);
  useDocumentTitle('Project Dashboard');
  const { can, scopeOf } = usePermission();
  const views: View[] = scopeOf(P.projectDashboard.view) === 'own' && can(P.project.create) ? ['own', 'team'] : ['own'];
  const [chosen, setChosen] = useState<View>('own');
  const view = views.includes(chosen) ? chosen : 'own';
  const { data, isPending, isError, error, refetch } = useProjectDashboard(view);

  const byMonth = useMemo(() => MONTHS.map((month, index) => ({ month, hours: data?.year.hours_by_month.find((entry) => entry.month === index + 1)?.hours ?? 0 })), [data]);
  const taskStatus = useMemo(() => (data?.task_status ?? []).map((entry) => ({ name: TASK_STATUS[entry.status].label, value: entry.count })), [data]);

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isPending || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />;
  const scope = data.view === 'all' ? 'Across every project' : data.view === 'team' ? 'Across the projects you manage' : 'Your own work';

  return (
    <div>
      <DashboardHeader title="Project Dashboard" subtitle={`Today ${formatDate(data.today)}`} />
      {views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosen(tabValue as View)} className="mb-4">
          <TabsList look="sub" aria-label="Dashboard view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Projects" value={data.projects.active} icon={Building2} tone="blue" hint={`${data.projects.total} total`} to="/project/projects" />
        <StatCard label="Tasks" value={data.tasks.total} icon={CheckSquare} tone="purple" hint={`${data.tasks.done} done`} to="/project/tasks" />
        <StatCard label="Overdue Tasks" value={data.overdue_tasks} icon={AlertTriangle} tone="red" hint="Needs attention" to="/project/tasks" />
        <StatCard label="Hours Logged" value={data.hours_logged.this_month} icon={Clock} tone="green" hint={`${data.hours_logged.total} all time`} to="/project/timesheets" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title="Hours logged by month" subtitle={`${scope} · ${data.year.year}`}>
            <SeriesChart data={byMonth} xKey="month" type="bar" series={[{ key: 'hours', label: 'Hours', color: chartColor(1) }]} emptyText="No hours logged this year" />
          </ChartCard>
        </div>
        <ChartCard title="Tasks by status" subtitle={scope}>
          <DonutChart data={taskStatus} totalLabel="Tasks" emptyText="No tasks yet" />
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListCard title="Upcoming Milestones" subtitle="Soonest first" count={data.upcoming_milestones.length} to="/project/milestones" isEmpty={data.upcoming_milestones.length === 0} empty="No milestone is due soon">
          <UpcomingMilestonesList items={data.upcoming_milestones} />
        </ListCard>
        <ListCard title="Overdue Tasks" subtitle="Longest overdue first" count={data.overdue_task_list.length} to="/project/tasks" isEmpty={data.overdue_task_list.length === 0} empty="Nothing is overdue">
          <OverdueTasksList items={data.overdue_task_list} />
        </ListCard>
      </div>
    </div>
  );
}
