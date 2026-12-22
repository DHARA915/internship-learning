import { ListCard } from '@/components/common/dashboard';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { waitingRequests } from '../../utils/dashboardData';
import { daysLeftLabel, plural } from '../../utils/dashboardFormat';
import { ListRow } from '../ListRow';
import { Panel, PanelRow, Section } from '../Section';

const dates = (start: string, end: string) => (start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`);
/** "Dec. 24": a birthday comes round every year. */
const dayAndMonth = (date: string) => formatDate(date).replace(/, \d{4}$/, '');

/** What needs attention today and what is coming: requests to decide, who is away, birthdays, holidays and new joiners (or, for an employee, their own requests, leave and assets). */
export function UpcomingSection({ data }: { data: MainDashboard }) {
  const { view, today, employee, leave, birthdays, assets } = data;
  const own = view === 'personal';
  const waiting = waitingRequests(data);
  const joined = employee.new_employees;
  return (
    <Section title="Today & Coming Up">
      <PanelRow>
        <Panel>
          <ListCard title={own ? 'My Requests' : 'Waiting for a Decision'} subtitle={own ? 'Not decided yet' : 'Requests nobody has decided yet'} isEmpty={!waiting.length} empty="Nothing is waiting">
            {waiting.map((row) => <ListRow key={row.key} title={row.label} right={<Badge tone="purple">{row.count}</Badge>} to={row.to} />)}
          </ListCard>
        </Panel>
        {leave && !own && (
          <Panel>
            <ListCard title="On Leave Today" subtitle="Approved leave covering today" count={leave.on_leave_today.count} to="/leave/dashboard" isEmpty={!leave.on_leave_today.people.length} empty="Nobody is on leave today">
              {leave.on_leave_today.people.map((person) => <ListRow key={`${person.badge_id}-${person.start_date}`} title={person.employee_name} detail={`${person.leave_type} · ${dates(person.start_date, person.end_date)}`} right={plural(person.days, 'day')} />)}
            </ListCard>
          </Panel>
        )}
        {leave && (
          <Panel>
            <ListCard title={own ? 'My Upcoming Leave' : 'Upcoming Leave'} subtitle="Approved, next 30 days" count={leave.upcoming.length} isEmpty={!leave.upcoming.length} empty="No leave coming up">
              {leave.upcoming.map((entry) => (
                <ListRow key={`${entry.badge_id}-${entry.start_date}`} title={own ? entry.leave_type : entry.employee_name} detail={`${own ? '' : `${entry.leave_type} · `}${dates(entry.start_date, entry.end_date)}`} right={plural(entry.days, 'day')} />
              ))}
            </ListCard>
          </Panel>
        )}
      </PanelRow>
      <PanelRow>
        {birthdays && (
          <Panel>
            <ListCard title="Upcoming Birthdays" subtitle="Next 30 days" count={birthdays.total} isEmpty={!birthdays.rows.length} empty="No birthdays in the next 30 days">
              {birthdays.rows.map((person) => <ListRow key={person.id} title={person.name} detail={[dayAndMonth(person.date), person.department].filter(Boolean).join(' · ')} photo={person.photo_url} right={<Badge tone="pink">{daysLeftLabel(today, person.date)}</Badge>} />)}
            </ListCard>
          </Panel>
        )}
        {leave && (
          <Panel>
            <ListCard title="Upcoming Holidays" subtitle="Company holidays" to="/leave/holidays" isEmpty={!leave.holidays.length} empty="No holidays coming up">
              {leave.holidays.map((holiday) => <ListRow key={`${holiday.name}-${holiday.start_date}`} title={holiday.name} detail={dates(holiday.start_date, holiday.end_date)} right={<Badge tone="pink">{daysLeftLabel(today, holiday.start_date)}</Badge>} />)}
            </ListCard>
          </Panel>
        )}
        {joined && (
          <Panel>
            <ListCard title="New Employees" subtitle="Joined in the last 30 days" count={joined.total} to="/employee/employee-view" isEmpty={!joined.rows.length} empty="No new joiners">
              {joined.rows.map((person) => <ListRow key={person.id} title={person.name} detail={[person.job_position, person.department].filter(Boolean).join(' · ')} photo={person.photo_url} right={formatDate(person.date_joining)} />)}
            </ListCard>
          </Panel>
        )}
        {assets && own && (
          <Panel>
            <ListCard title="Assets With Me" subtitle="Given to you, not yet returned" count={assets.holding.units} to="/assets/request-allocation" isEmpty={!assets.held.length} empty="You hold no company asset">
              {assets.held.map((item) => <ListRow key={item.serial_no} title={item.asset_name} detail={item.serial_no} right={formatDate(item.assigned_at)} />)}
            </ListCard>
          </Panel>
        )}
      </PanelRow>
    </Section>
  );
}
