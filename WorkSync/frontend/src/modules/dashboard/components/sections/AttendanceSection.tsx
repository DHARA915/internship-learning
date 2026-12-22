import { ChartCard, chartColor, DonutChart, ListCard, SeriesChart } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { attendanceToday, attendanceTrend } from '../../utils/dashboardData';
import { ListRow } from '../ListRow';
import { Panel, PanelRow, Section } from '../Section';

/** The last two weeks, with today's headcount next to it (team, company) or the viewer's own shifts for the week (personal). */
export function AttendanceSection({ attendance, week }: { attendance: NonNullable<MainDashboard['attendance']>; week: NonNullable<MainDashboard['employee']['me']>['week'] | undefined }) {
  const own = attendance.view === 'own';
  return (
    <Section title="Attendance" to="/attendance/dashboard">
      <PanelRow>
        <Panel wide>
          <ChartCard title={own ? 'My Hours, Last 14 Days' : 'Attendance, Last 14 Days'} subtitle={own ? 'Hours worked per day' : 'People who checked in, by day of the month'}>
            <SeriesChart data={attendanceTrend(attendance)} xKey="day" stacked={!own} emptyText="No attendance in the last 14 days"
              series={own ? [{ key: 'hours', label: 'Hours', color: chartColor(1) }] : [{ key: 'on_time', label: 'On Time', color: chartColor(1) }, { key: 'late', label: 'Late', color: chartColor(0) }]} />
          </ChartCard>
        </Panel>
        {!own && (
          <Panel>
            <ChartCard title="Attendance Today" subtitle="Where everyone is right now">
              <DonutChart data={attendanceToday(attendance)} totalLabel="People" legendLimit={4} emptyText="Nobody to show" />
            </ChartCard>
          </Panel>
        )}
        {own && week && (
          <Panel>
            <ListCard title="My Week" subtitle="Your shift for the next 7 days" isEmpty={!week.length} empty="No shift on record">
              {week.map((day) => <ListRow key={day.date} title={day.off ? 'Day Off' : (day.shift_name ?? 'No shift')} detail={formatDate(day.date)} right={!day.off && day.start_time ? `${day.start_time} – ${day.end_time}` : ''} />)}
            </ListCard>
          </Panel>
        )}
      </PanelRow>
    </Section>
  );
}
