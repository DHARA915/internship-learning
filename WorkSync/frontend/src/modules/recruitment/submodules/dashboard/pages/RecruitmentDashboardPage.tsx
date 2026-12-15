import { useMemo } from 'react';
import { Briefcase, CalendarCheck, UserCheck, Users } from 'lucide-react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useRecruitmentDashboard } from '@/hooks/queries/recruitment/useRecruitmentDashboard';
import { Button } from '@/components/ui/button';
import { ChartCard, chartColor, DashboardHeader, DonutChart, ListCard, SeriesChart, StatCard } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { formatDate } from '@/utils/date';
import { STAGE_TYPE_LABEL } from '../../configuration/constants/stageTypes';
import { RecentHiresList, UpcomingInterviewsList } from '../components/DashboardRows';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** /recruitment/dashboard: open jobs, applications, hires, the pipeline funnel and upcoming interviews. HR only, company-wide. */
export default function RecruitmentDashboardPage() {
  useLiveRefresh(LIVE_TOPICS.recruitment, queryKeys.recruitment.all);
  useDocumentTitle('Recruitment Dashboard');
  const { data, isPending, isError, error, refetch } = useRecruitmentDashboard();

  const byMonth = useMemo(() => MONTHS.map((month, index) => ({ month, count: data?.year.applications_by_month.find((entry) => entry.month === index + 1)?.count ?? 0 })), [data]);
  const funnel = useMemo(() => (data?.funnel ?? []).map((entry) => ({ name: STAGE_TYPE_LABEL[entry.stage_type], value: entry.count })), [data]);

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isPending || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />;

  return (
    <div>
      <DashboardHeader title="Recruitment Dashboard" subtitle={`Today ${formatDate(data.today)}`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open Jobs" value={data.open_jobs.open} icon={Briefcase} tone="blue" hint={`${data.open_jobs.published} published · ${data.open_jobs.draft} draft`} to="/recruitment/open-jobs" />
        <StatCard label="Applications" value={data.applications.total} icon={Users} tone="purple" hint={`${data.applications.this_month} this month`} to="/recruitment/candidates" />
        <StatCard label="Hires" value={data.hires.total} icon={UserCheck} tone="green" hint={`${data.hires.this_month} this month`} />
        <StatCard label="Interviews Scheduled" value={data.interviews_upcoming} icon={CalendarCheck} tone="amber" hint="Upcoming" to="/recruitment/interviews" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title="Applications by month" subtitle={`Candidates applied · ${data.year.year}`}>
            <SeriesChart data={byMonth} xKey="month" type="bar" series={[{ key: 'count', label: 'Applications', color: chartColor(1) }]} emptyText="No applications this year" />
          </ChartCard>
        </div>
        <ChartCard title="Pipeline funnel" subtitle="Candidates by current stage">
          <DonutChart data={funnel} totalLabel="Candidates" emptyText="No candidates in the pipeline" />
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListCard title="Upcoming Interviews" subtitle="Soonest first" count={data.upcoming_interviews.length} to="/recruitment/interviews" isEmpty={data.upcoming_interviews.length === 0} empty="No interview is scheduled">
          <UpcomingInterviewsList items={data.upcoming_interviews} />
        </ListCard>
        <ListCard title="Recently Hired" subtitle="Newest first" count={data.recent_hires.length} to="/recruitment/candidates" isEmpty={data.recent_hires.length === 0} empty="Nobody has been hired yet">
          <RecentHiresList items={data.recent_hires} />
        </ListCard>
      </div>
    </div>
  );
}
