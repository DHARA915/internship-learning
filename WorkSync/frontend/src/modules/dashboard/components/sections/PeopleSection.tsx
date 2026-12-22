import { ChartCard, chartColor, DonutChart, HorizontalBarChart, SeriesChart } from '@/components/common/dashboard';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { jobPositions } from '../../utils/dashboardData';
import { Panel, PanelRow, Section } from '../Section';

/**
 * Who works here. The company: people per department, hires against leavers, work types. A team is usually one department with little coming and
 * going, so its manager gets job positions instead. Nothing on a personal dashboard.
 */
export function PeopleSection({ employee }: { employee: MainDashboard['employee'] }) {
  const { charts } = employee;
  if (!charts) return null;
  const team = employee.view === 'team';
  return (
    <Section title={team ? 'My Team' : 'People'} to="/employee/dashboard">
      <PanelRow>
        {team ? (
          <Panel wide>
            <ChartCard title="Team by Job Position" subtitle="Active employees, including you">
              <HorizontalBarChart data={jobPositions(charts.position_headcount)} labelWidth={150} emptyText="No employees yet" />
            </ChartCard>
          </Panel>
        ) : (
          <>
            <Panel>
              <ChartCard title="Employees by Department" subtitle="Active employees">
                <HorizontalBarChart data={charts.departments} labelWidth={130} emptyText="No employees yet" />
              </ChartCard>
            </Panel>
            <Panel wide>
              <ChartCard title="Hires and Leavers" subtitle={`Last 6 months · turnover ${charts.turnover.rate}%`}>
                <SeriesChart data={charts.turnover.months} xKey="label" type="line" series={[{ key: 'hires', label: 'Hires', color: chartColor(1) }, { key: 'leavers', label: 'Leavers', color: chartColor(0) }]} emptyText="No hires or leavers in the last 6 months" />
              </ChartCard>
            </Panel>
          </>
        )}
        <Panel>
          <ChartCard title={team ? 'Team by Work Type' : 'Employees by Work Type'} subtitle="Active employees">
            <DonutChart data={charts.work_types} totalLabel="Employees" legendLimit={4} emptyText="No employees yet" />
          </ChartCard>
        </Panel>
      </PanelRow>
    </Section>
  );
}
