import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { DashboardHeader } from '@/components/common/dashboard';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useMainDashboard } from '@/hooks/queries/dashboard/useMainDashboard';
import { ModuleCards } from '../components/ModuleCards';
import type { MainDashboardView } from '../types/mainDashboard.types';

const TITLE: Record<MainDashboardView, string> = { company: 'Dashboard', team: 'Team Dashboard', personal: 'My Dashboard' };
const SCOPE_NOTE: Record<MainDashboardView, string> = {
  company: 'A summary across every module you manage.',
  team: 'Your team: you and the people who report to you.',
  personal: 'Your own numbers across every module you use.',
};

/**
 * The top-level "Dashboard" (Horilla): every role lands here. One headline card per module the viewer may open
 * (Attendance, Leave, Assets, Payroll, Recruitment, Project), reusing that module's own Dashboard numbers — a card
 * links straight to that module's full Dashboard page for the detail behind it.
 */
export default function MainDashboardPage() {
  useDocumentTitle('Dashboard');
  const { data, isLoading, error, refetch } = useMainDashboard();

  if (error) return <EmptyState title={error.message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isLoading || !data) return <p className="p-6 text-sm text-text-soft">Loading…</p>;

  return (
    <div>
      <DashboardHeader title={TITLE[data.view]} subtitle={SCOPE_NOTE[data.view]} />
      <ModuleCards modules={data.modules} />
    </div>
  );
}
