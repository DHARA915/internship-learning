import { ChartCard, chartColor, DonutChart, SeriesChart } from '@/components/common/dashboard';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { byMonth } from '../../utils/dashboardFormat';
import { Panel, PanelRow, Section } from '../Section';

/** The year's leave by month and type; on a personal dashboard, what is left of each balance instead of the months. */
export function LeaveSection({ leave }: { leave: NonNullable<MainDashboard['leave']> }) {
  const own = leave.view === 'own';
  return (
    <Section title="Leave" to="/leave/dashboard">
      <PanelRow>
        <Panel wide>
          {own ? (
            <ChartCard title="My Leave Balance" subtitle="Days used and still available, by leave type">
              <SeriesChart data={leave.balances.map((balance) => ({ ...balance, leave_type: balance.leave_type.replace(/ leave$/i, '') }))} xKey="leave_type" stacked series={[{ key: 'available_days', label: 'Available', color: chartColor(1) }, { key: 'used_days', label: 'Used', color: chartColor(2) }]} emptyText="No leave days assigned yet" />
            </ChartCard>
          ) : (
            <ChartCard title="Leave by Month" subtitle={`Approved days, by the month the leave starts · ${leave.year.year}`}>
              <SeriesChart data={byMonth(leave.year.by_month, { days: 0 })} xKey="month" series={[{ key: 'days', label: 'Days', color: chartColor(3) }]} emptyText="No approved leave this year" />
            </ChartCard>
          )}
        </Panel>
        <Panel>
          <ChartCard title={own ? 'My Leave by Type' : 'Leave by Type'} subtitle={`Approved days · ${leave.year.year}`}>
            <DonutChart data={leave.year.by_type.map((entry) => ({ name: entry.name, value: entry.days }))} totalLabel="Days" legendLimit={4} emptyText="No approved leave this year" />
          </ChartCard>
        </Panel>
      </PanelRow>
    </Section>
  );
}
