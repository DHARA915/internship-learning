import { useMemo, useState, type ReactNode } from 'react';
import { Briefcase, Clock, FileText, UserCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import {
  ChartCard, CustomizeDashboard, DashboardHeader, DonutChart, GroupedStackChart, HorizontalBarChart, ListCard, SeriesChart, StatCard, applyLayout,
  type DashboardLayout, type DashboardWidget, type StatTone,
} from '@/components/common/dashboard';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { usePreference } from '@/hooks/queries/auth/usePreference';
import { useEmployeeDashboard } from '@/hooks/queries/employee/useEmployeeDashboard';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { formatDate } from '@/utils/date';
import type { DashboardCharts, DashboardView, EmployeeDashboard } from '../types/dashboard.types';
import { DocumentsToExpire } from '../components/DocumentsToExpire';
import { MyRotations } from '../components/MyRotations';
import { MyWeek } from '../components/MyWeek';
import { PersonRow } from '../components/PersonRow';

const CARD_STYLE: Record<string, { icon: typeof FileText; tone: StatTone }> = {
  document_requests: { icon: FileText, tone: 'blue' }, work_type_requests: { icon: Briefcase, tone: 'blue' },
  shift_requests: { icon: Clock, tone: 'amber' }, shift_allocations: { icon: UserCheck, tone: 'green' },
};

/** The widgets each dashboard has (Horilla "Customize Dashboard" lists the charts). Personal has no charts of the company. */
const WIDGETS: Record<DashboardView, DashboardWidget[]> = {
  company: [
    { key: 'work_types', label: 'Work Type Distribution' }, { key: 'shifts', label: 'Shift Distribution' }, { key: 'departments', label: 'Department Distribution' },
    { key: 'per_manager', label: 'Employees Per Reporting Manager' }, { key: 'turnover', label: 'Hire vs Turnover' }, { key: 'job_positions', label: 'Job Position Headcount by Department' },
  ],
  team: [
    { key: 'work_types', label: 'Work Type Distribution' }, { key: 'shifts', label: 'Shift Distribution' }, { key: 'departments', label: 'Department Distribution' },
    { key: 'per_manager', label: 'Employees Per Reporting Manager' }, { key: 'turnover', label: 'Hire vs Turnover' }, { key: 'position_headcount', label: 'Headcount by Job Position' },
  ],
  personal: [{ key: 'my_week', label: 'My Week' }, { key: 'my_rotations', label: 'My Rotations' }],
};

const TITLE: Record<DashboardView, string> = { company: 'Employee Dashboard', team: 'Team Dashboard', personal: 'My Dashboard' };
const SCOPE_NOTE: Record<DashboardView, string> = { company: '', team: 'Your team: you and the people who report to you.', personal: 'Your own requests, schedule and documents.' };

/** Hire vs Turnover: monthly lines for everyone, or hires and leavers per department, with Horilla's Overall / By Department switch. */
function Turnover({ t }: { t: DashboardCharts['turnover'] }) {
  const [mode, setMode] = useState<'overall' | 'department'>('overall');
  const toggle = (
    <div role="group" aria-label="Group" className="flex gap-1 rounded-md bg-muted p-0.5 text-xs">
      {(['overall', 'department'] as const).map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
          className={cn('rounded px-2.5 py-1 font-medium', mode === m ? 'bg-card text-primary shadow-sm' : 'text-text-soft')}>{m === 'overall' ? 'Overall' : 'By Department'}</button>
      ))}
    </div>
  );
  return (
    <ChartCard title="Hire vs Turnover" subtitle={`6-month turnover rate: ${t.rate}%`} action={toggle}>
      {mode === 'overall'
        ? <SeriesChart data={t.months} xKey="label" type="line" series={[{ key: 'hires', label: 'Hires', color: '#22c55e' }, { key: 'leavers', label: 'Leavers', color: '#e54f38' }]} emptyText="No hires or leavers in the last 6 months" />
        : <SeriesChart data={t.by_department} xKey="department" series={[{ key: 'hires', label: 'Hires', color: '#22c55e' }, { key: 'leavers', label: 'Leavers', color: '#e54f38' }]} emptyText="No hires or leavers in the last 6 months" />}
    </ChartCard>
  );
}

function chartFor(key: string, charts: DashboardCharts): ReactNode {
  switch (key) {
    case 'work_types': return <ChartCard title="Work Type Distribution" subtitle="Active employees by work type"><DonutChart data={charts.work_types} legendLimit={2} /></ChartCard>;
    case 'shifts': return <ChartCard title="Shift Distribution" subtitle="Active employees by assigned shift"><DonutChart data={charts.shifts} /></ChartCard>;
    case 'departments': return <ChartCard title="Department Distribution" subtitle="Active employees by department"><DonutChart data={charts.departments} legendLimit={2} /></ChartCard>;
    case 'per_manager': return <ChartCard title="Employees Per Reporting Manager" subtitle="Active direct reports, top 10 managers"><HorizontalBarChart data={charts.per_manager} labelWidth={120} /></ChartCard>;
    case 'turnover': return <Turnover t={charts.turnover} />;
    case 'job_positions': return (
      <ChartCard title="Job Position Headcount by Department" subtitle="Active employees per department, stacked by job position">
        <GroupedStackChart moreLabel={(n) => `+${n} Departments`} emptyText="No employees to show"
          groups={charts.job_positions.rows.map((r) => ({
            name: String(r.department),
            segments: charts.job_positions.positions.filter((p) => Number(r[p] ?? 0) > 0).map((p) => ({ name: p, value: Number(r[p]) })),
          }))} />
      </ChartCard>
    );
    case 'position_headcount': return (
      <ChartCard title="Headcount by Job Position" subtitle="Active team members per job position, stacked by department">
        <GroupedStackChart moreLabel={(n) => `+${n} Departments`} emptyText="No employees to show"
          groups={charts.position_headcount.rows.map((r) => ({
            name: String(r.position),
            segments: charts.position_headcount.departments.filter((d) => Number(r[d] ?? 0) > 0).map((d) => ({ name: d, value: Number(r[d]) })),
          }))} />
      </ChartCard>
    );
    default: return null;
  }
}

function Side({ data }: { data: EmployeeDashboard }) {
  const joined = data.new_employees;
  return (
    <div className="flex flex-col gap-5">
      {joined && (
        <ListCard title="New Employees" subtitle="Joined in the last 30 days" count={joined.total} to="/employee/employee-view" isEmpty={!joined.rows.length} empty="No new joiners">
          {joined.rows.map((p) => <PersonRow key={p.id} name={p.name} photo={p.photo_url} detail={[p.job_position, p.department].filter(Boolean).join(' · ')} pill={formatDate(p.date_joining)} />)}
        </ListCard>
      )}
      <DocumentsToExpire data={data.expiring_documents} personal={data.view === 'personal'} />
    </div>
  );
}

/**
 * Employee → Dashboard (Horilla). One page, three dashboards chosen by the server from the dashboard permission's scope:
 * company (HR), team (reporting managers) and personal (employees). Cards link to the matching request list; Customize
 * shows, hides and reorders the widgets and is saved per user.
 */
export default function EmployeeDashboardPage() {
  useDocumentTitle('Dashboard');
  const { can } = usePermission();
  const { data, isLoading, error, refetch } = useEmployeeDashboard();
  // A request decided or a shift changed by someone else updates the numbers without a reload.
  useLiveRefresh(LIVE_TOPICS.shiftRequests, queryKeys.employeeDashboard.all, can(PERMISSIONS.shiftRequest.view));
  useLiveRefresh(LIVE_TOPICS.workTypeRequests, queryKeys.employeeDashboard.all, can(PERMISSIONS.workTypeRequest.view));
  useLiveRefresh(LIVE_TOPICS.documentRequests, queryKeys.employeeDashboard.all, can(PERMISSIONS.documentRequest.view));

  const view = data?.view ?? 'company';
  const [layouts, saveLayouts] = usePreference<Partial<Record<DashboardView, DashboardLayout>>>(PREFERENCE_KEYS.employeeDashboardLayout);
  const layout = layouts?.[view];
  const widgets = WIDGETS[view];
  const { visible } = useMemo(() => applyLayout(widgets, layout), [widgets, layout]);

  if (error) return <EmptyState title={error.message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isLoading || !data) return <p className="p-6 text-sm text-text-soft">Loading…</p>;

  const today = new Date(`${data.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const body = (key: string) => {
    if (key === 'my_week') return <MyWeek week={data.me?.week ?? []} today={data.date} />;
    if (key === 'my_rotations') return <MyRotations shift={data.me?.shift_rotation ?? null} workType={data.me?.work_type_rotation ?? null} />;
    return data.charts ? chartFor(key, data.charts) : null;
  };

  return (
    <div>
      <DashboardHeader title={TITLE[view]} subtitle={[today, SCOPE_NOTE[view]].filter(Boolean).join(' · ')}
        action={<CustomizeDashboard widgets={widgets} layout={layout} onChange={(next) => saveLayouts((all) => ({ ...all, [view]: next }))} />} />
      {!!data.cards.length && (
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.cards.map((c) => <StatCard key={c.key} label={c.label} value={c.value} hint={c.hint} to={c.to} icon={CARD_STYLE[c.key]?.icon ?? FileText} tone={CARD_STYLE[c.key]?.tone} />)}
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5 self-start lg:grid-cols-2">
          {visible.map((w) => <div key={w.key} className={cn('min-w-0', (w.key === 'job_positions' || w.key === 'position_headcount' || w.key === 'my_week') && 'lg:col-span-2')}>{body(w.key)}</div>)}
          {!visible.length && <p className="text-sm text-text-soft">All widgets are hidden. Use Customize to show them again.</p>}
        </div>
        <Side data={data} />
      </div>
    </div>
  );
}
