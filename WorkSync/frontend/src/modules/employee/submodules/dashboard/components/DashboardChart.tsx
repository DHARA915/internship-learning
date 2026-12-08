import type { ReactNode } from 'react';
import { ChartCard, DonutChart, GroupedStackChart, HorizontalBarChart } from '@/components/common/dashboard';
import type { DashboardCharts, DashboardView } from '../types/dashboard.types';
import { HireVsTurnover } from './HireVsTurnover';

/** The chart card for a widget key (the Customize list and the page use the same keys). */
export function DashboardChart({ widgetKey: key, charts, view }: { widgetKey: string; charts: DashboardCharts; view: DashboardView }): ReactNode {
  switch (key) {
    case 'work_types': return <ChartCard title="Work Type Distribution" subtitle="Active employees by work type"><DonutChart data={charts.work_types} legendLimit={2} /></ChartCard>;
    case 'shifts': return <ChartCard title="Shift Distribution" subtitle="Active employees by assigned shift"><DonutChart data={charts.shifts} /></ChartCard>;
    case 'departments': return <ChartCard title="Department Distribution" subtitle={view === 'team' ? 'Active and inactive employees by department' : 'Active employees by department'}><DonutChart data={charts.departments} legendLimit={2} /></ChartCard>;
    case 'per_manager': return <ChartCard title="Employees Per Reporting Manager" subtitle="Active direct reports, top 10 managers"><HorizontalBarChart data={charts.per_manager} labelWidth={120} /></ChartCard>;
    case 'turnover': return <HireVsTurnover t={charts.turnover} />;
    case 'job_positions': return (
      <ChartCard title="Job Position Headcount by Department" subtitle="Active employees per department, stacked by job position">
        <GroupedStackChart moreLabel={(count) => `+${count} Departments`} emptyText="No employees to show"
          groups={charts.job_positions.rows.map((row) => ({
            name: String(row.department),
            segments: charts.job_positions.positions.filter((position) => Number(row[position] ?? 0) > 0).map((position) => ({ name: position, value: Number(row[position]) })),
          }))} />
      </ChartCard>
    );
    case 'position_headcount': return (
      <ChartCard title="Headcount by Job Position" subtitle="Active team members per job position, stacked by department">
        <GroupedStackChart moreLabel={(count) => `+${count} Departments`} emptyText="No employees to show"
          groups={charts.position_headcount.rows.map((row) => ({
            name: String(row.position),
            segments: charts.position_headcount.departments.filter((department) => Number(row[department] ?? 0) > 0).map((department) => ({ name: department, value: Number(row[department]) })),
          }))} />
      </ChartCard>
    );
    default: return null;
  }
}
