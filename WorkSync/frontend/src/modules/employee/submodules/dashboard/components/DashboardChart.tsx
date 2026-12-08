import type { ReactNode } from 'react';
import { ChartCard, DonutChart, GroupedStackChart, HorizontalBarChart } from '@/components/common/dashboard';
import type { DashboardCharts } from '../types/dashboard.types';
import { HireVsTurnover } from './HireVsTurnover';

/** The chart card for a widget key (the Customize list and the page use the same keys). */
export function DashboardChart({ widgetKey: key, charts }: { widgetKey: string; charts: DashboardCharts }): ReactNode {
  switch (key) {
    case 'work_types': return <ChartCard title="Work Type Distribution" subtitle="Active employees by work type"><DonutChart data={charts.work_types} legendLimit={2} /></ChartCard>;
    case 'shifts': return <ChartCard title="Shift Distribution" subtitle="Active employees by assigned shift"><DonutChart data={charts.shifts} /></ChartCard>;
    case 'departments': return <ChartCard title="Department Distribution" subtitle="Active employees by department"><DonutChart data={charts.departments} legendLimit={2} /></ChartCard>;
    case 'per_manager': return <ChartCard title="Employees Per Reporting Manager" subtitle="Active direct reports, top 10 managers"><HorizontalBarChart data={charts.per_manager} labelWidth={120} /></ChartCard>;
    case 'turnover': return <HireVsTurnover t={charts.turnover} />;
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
