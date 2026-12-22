import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { DashboardHeader, StatCard } from '@/components/common/dashboard';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useMainDashboard } from '@/hooks/queries/dashboard/useMainDashboard';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { cn } from '@/lib/cn';
import { AssetSection } from '../components/sections/AssetSection';
import { AttendanceSection } from '../components/sections/AttendanceSection';
import { LeaveSection } from '../components/sections/LeaveSection';
import { PayrollSection } from '../components/sections/PayrollSection';
import { PeopleSection } from '../components/sections/PeopleSection';
import { ProjectSection } from '../components/sections/ProjectSection';
import { RecruitmentSection } from '../components/sections/RecruitmentSection';
import { UpcomingSection } from '../components/sections/UpcomingSection';
import type { MainDashboardView } from '../types/mainDashboard.types';
import { headlineCards } from '../utils/headlineCards';

const TITLE: Record<MainDashboardView, string> = { company: 'Dashboard', team: 'Team Dashboard', personal: 'My Dashboard' };
const SCOPE_NOTE: Record<MainDashboardView, string> = { company: 'The whole company at a glance', team: 'Your team at a glance', personal: 'Your own work at a glance' };

/**
 * The top-level "Dashboard" every role lands on: headline numbers, what needs attention today, then a section of charts per module the viewer may
 * open. The server decides the view (company, team, personal) and leaves out what the viewer may not see; every number is the module's own.
 */
export default function MainDashboardPage() {
  useDocumentTitle('Dashboard');
  const { can } = usePermission();
  const { data, isLoading, error, refetch } = useMainDashboard();
  const refreshed = queryKeys.mainDashboard.all;
  useLiveRefresh(LIVE_TOPICS.attendance, refreshed, can(P.attendanceDashboard.view));
  useLiveRefresh(LIVE_TOPICS.assets, refreshed, can(P.assetDashboard.view));
  useLiveRefresh(LIVE_TOPICS.payroll, refreshed, can(P.payrollDashboard.view));
  useLiveRefresh(LIVE_TOPICS.recruitment, refreshed, can(P.recruitmentDashboard.view));
  useLiveRefresh(LIVE_TOPICS.project, refreshed, can(P.projectDashboard.view));
  useLiveRefresh(LIVE_TOPICS.shiftRequests, refreshed, can(P.shiftRequest.view));
  useLiveRefresh(LIVE_TOPICS.workTypeRequests, refreshed, can(P.workTypeRequest.view));

  if (error) return <EmptyState title={error.message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isLoading || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" role="status" aria-label="Loading the dashboard" />;

  const cards = headlineCards(data);
  const today = new Date(`${data.today}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <div>
      <DashboardHeader title={TITLE[data.view]} subtitle={`${today} · ${SCOPE_NOTE[data.view]}`} />
      <div className={cn('grid gap-4 sm:grid-cols-2', cards.length % 3 === 0 ? 'xl:grid-cols-3' : 'xl:grid-cols-4')}>
        {cards.map(({ key, ...card }) => <StatCard key={key} {...card} />)}
      </div>
      <UpcomingSection data={data} />
      {data.attendance && <AttendanceSection attendance={data.attendance} week={data.employee.me?.week} />}
      {data.leave && <LeaveSection leave={data.leave} />}
      <PeopleSection employee={data.employee} />
      {data.assets && data.view !== 'personal' && <AssetSection assets={data.assets} categories={data.asset_categories} />}
      {data.payroll && <PayrollSection payroll={data.payroll} />}
      {data.recruitment && <RecruitmentSection recruitment={data.recruitment} />}
      {data.project && <ProjectSection project={data.project} />}
    </div>
  );
}
