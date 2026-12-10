import { useMemo, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { DatesSetArg, EventContentArg } from '@fullcalendar/core';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useAttendanceCalendar } from '@/hooks/queries/attendance/useAttendanceCalendar';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormField } from '@/components/common/form-field';
import { EmptyState } from '@/components/common/EmptyState';
import { CREDIT_LABEL, formatHoursMinutes } from '../../../shared/attendance.format';
import { lookupsForView } from '../../../shared/workInfoFilters';
import { PageTitle } from '../../../shared/PageTitle';
import { STATE_LOOK } from '@/components/common/stateColors';
import { leaveMarkLabel } from '../../../shared/leaveMark';
import { CalendarDayDialog } from '../components/CalendarDayDialog';
import { currentMonth, monthTitle } from '../utils/monthGrid';
import type { CalendarDay, CalendarView } from '../types/calendar.types';

const MONTH_OPTIONS = Array.from({ length: 12 }, (_month, index) => ({ value: String(index + 1), label: monthTitle(`2026-${String(index + 1).padStart(2, '0')}`).split(' ')[0]! }));
const TAB_LABEL: Record<CalendarView, string> = { own: 'My Calendar', team: 'Team Calendar' };

/**
 * /attendance/calendar: a month, day by day, showing ONLY Confirmed attendance (a Pending day appears once a manager or HR confirms it).
 * "My Calendar" is your own days; "Team Calendar" is the people your scope reaches (without you), with an Employee and a Department filter.
 * An employee sees their own; a manager the team; HR everyone. Click a day to see who worked it.
 */
export default function AttendanceCalendarPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const { scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: on your own profile it works exactly like this page; on someone else's it shows only that employee.
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const mayOwn = pinned === undefined && employeeId !== null;
  const mayTeam = pinned !== undefined ? reaches(P.attendanceCalendar.view, pinned) : ![null, 'own'].includes(scopeOf(P.attendanceCalendar.view));
  const views: CalendarView[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosenView, setChosenView] = useState<CalendarView>(views[0] ?? 'own');
  const view: CalendarView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const [month, setMonth] = useState(currentMonth());
  const [chosenEmployee, setEmployee] = useState('');
  const employee = pinned !== undefined ? String(pinned) : chosenEmployee;
  const [department, setDepartment] = useState('');
  const [opened, setOpened] = useState<string | null>(null);
  const calendar = useRef<FullCalendar>(null);

  const team = view === 'team';
  const filters = useMemo(() => ({ view, ...(team && employee && { employee_id: employee }), ...(team && department && { department_id: department }) }), [view, team, employee, department]);
  const { data, isError, error, refetch } = useAttendanceCalendar({ month, ...filters }, views.length > 0);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: scoped } = useScopedLookups(team ? P.attendanceCalendar.view : undefined);
  const lookups = lookupsForView(scoped, team, employeeId);

  const byDate = useMemo(() => new Map((data?.days ?? []).map((day) => [day.date, day])), [data]);
  const totals = useMemo(() => (data?.days ?? []).reduce((sum, day) => ({ days: sum.days + day.confirmed, minutes: sum.minutes + day.worked_minutes, credit: sum.credit + day.credit_days, overtime: sum.overtime + day.approved_overtime_minutes }), { days: 0, minutes: 0, credit: 0, overtime: 0 }), [data]);
  // One person's days show their times; several people on one date show how many were confirmed.
  const onePerson = !team || !!employee;

  // Only approved overtime is ever counted here, so the line just says "Overtime" (in blue, apart from the green of a Confirmed day).
  // Approved leave from Leave gets its own line in the leave colour: one person's leave by name, a team cell as a count.
  const cellText = (day: CalendarDay) => {
    const overtime = day.approved_overtime_minutes > 0 ? `Overtime ${formatHoursMinutes(day.approved_overtime_minutes)}` : null;
    const leave = onePerson ? (day.leave ? leaveMarkLabel(day.leave) : null) : (day.on_leave > 0 ? `${day.on_leave} on leave` : null);
    if (day.confirmed === 0) return { main: leave ?? '-', sub: null, overtime: null, leave: null, leaveOnly: true };
    return onePerson
      ? { main: `${day.check_in_time ?? '-'} – ${day.check_out_time ?? '-'}`, sub: `${formatHoursMinutes(day.worked_minutes)} worked${day.day_credit ? ` · ${CREDIT_LABEL[day.day_credit]}` : ''}`, overtime, leave, leaveOnly: false }
      : { main: `${day.confirmed} confirmed`, sub: `${formatHoursMinutes(day.worked_minutes)} worked`, overtime, leave, leaveOnly: false };
  };

  const events = useMemo(() => (data?.days ?? []).map((day) => ({ id: day.date, start: day.date, allDay: true, extendedProps: { day } })), [data]);
  const renderEvent = ({ event }: EventContentArg) => {
    const text = cellText(event.extendedProps.day as CalendarDay);
    return (
      <span className="flex min-w-0 flex-col px-1 py-0.5 text-left" aria-label={`${event.id}: ${text.main}${text.sub ? `, ${text.sub}` : ''}${text.overtime ? `, ${text.overtime}` : ''}${text.leave ? `, ${text.leave}` : ''}`}>
        <span className={cn('truncate font-medium tabular-nums', text.leaveOnly && STATE_LOOK.leave.text)}>{text.main}</span>
        {text.sub && <span className="truncate text-[11px] opacity-80 tabular-nums">{text.sub}</span>}
        {text.overtime && <span className={cn('truncate text-[11px] font-semibold', STATE_LOOK.overtime.text)}>{text.overtime}</span>}
        {text.leave && <span className={cn('truncate text-[11px] font-semibold', STATE_LOOK.leave.text)}>{text.leave}</span>}
      </span>
    );
  };
  // The library owns the visible month; follow it so the data request matches what is on screen.
  const onDatesSet = ({ view: shown }: DatesSetArg) => { const start = shown.currentStart; setMonth(`${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`); };
  const goTo = (target: string) => calendar.current?.getApi().gotoDate(`${target}-01`);
  const thisYear = new Date().getFullYear();
  const yearOptions = useMemo(() => {
    const shown = Number(month.slice(0, 4));
    const first = Math.min(thisYear - 5, shown), last = Math.max(thisYear + 1, shown);
    return Array.from({ length: last - first + 1 }, (_year, index) => ({ value: String(last - index), label: String(last - index) }));
  }, [month, thisYear]);

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  return (
    <div>
      {!embedded && <PageTitle value="Attendance Calendar" />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          {!embedded && <h1 className="text-lg font-semibold">Attendance Calendar</h1>}
          <p className="mt-0.5 text-xs text-text-soft">Only Confirmed days are shown, plus approved leave. A Pending day appears here once a manager or HR confirms it.</p>
        </div>
        {/* Pick the month and the year directly (no stepping through months one by one). */}
        <div className="flex items-end gap-2">
          <FormField type="select" name="calendar-month" id="cal-month" label="Month" value={String(Number(month.slice(5)))} className="w-[150px]"
            options={MONTH_OPTIONS} onChange={(value) => value && goTo(`${month.slice(0, 4)}-${String(value).padStart(2, '0')}`)} />
          <FormField type="select" name="calendar-year" id="cal-year" label="Year" value={month.slice(0, 4)} className="w-[100px]"
            options={yearOptions} onChange={(value) => value && goTo(`${value}-${month.slice(5)}`)} />
          <Button variant="outline" onClick={() => goTo(currentMonth())}>Today</Button>
        </div>
      </div>

      {views.length > 1 && pinned === undefined && (
        <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as CalendarView); setEmployee(''); setDepartment(''); }} className="mb-3">
          <TabsList look="sub" aria-label="Calendar view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}

      {team && pinned === undefined && (
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <FormField type="select" name="employee" id="cal-employee" label="Employee" value={employee} className="w-[240px]" placeholder="Everyone"
            options={(lookups?.employees ?? []).map((person) => ({ value: String(person.id), label: person.name }))} onChange={setEmployee} />
          <FormField type="select" name="department" id="cal-department" label="Department" value={department} className="w-[220px]" placeholder="All departments"
            options={(lookups?.departments ?? []).map((item) => ({ value: String(item.id), label: item.name }))} onChange={setDepartment} />
          {(employee || department) && <Button variant="link" className="text-xs" onClick={() => { setEmployee(''); setDepartment(''); }}>Clear filters</Button>}
        </div>
      )}

      <div className="rounded-md bg-card p-3 shadow-card">
        <p className="mb-3 text-sm text-text-soft" data-testid="calendar-totals">
          <strong className="text-foreground">{totals.days}</strong> Confirmed day{totals.days === 1 ? '' : 's'} · <strong className="text-foreground">{totals.credit}</strong> day{totals.credit === 1 ? '' : 's'} counted (Full 1, Half ½) · <strong className="text-foreground">{formatHoursMinutes(totals.minutes)}</strong> worked{totals.overtime > 0 && <> · <span className={cn('font-semibold', STATE_LOOK.overtime.text)}>Overtime {formatHoursMinutes(totals.overtime)}</span></>} in {monthTitle(month)}
        </p>
        <div className="worksync-calendar">
          <FullCalendar ref={calendar} plugins={[dayGridPlugin, interactionPlugin]} initialView="dayGridMonth" firstDay={1} headerToolbar={false} height="auto" fixedWeekCount={false}
            showNonCurrentDates={false} events={events} eventContent={renderEvent} dayMaxEvents={1} datesSet={onDatesSet}
            eventClassNames="cursor-pointer" eventClick={({ event }) => setOpened(event.id)}
            dateClick={({ dateStr }) => { if (byDate.has(dateStr)) setOpened(dateStr); }} />
        </div>
      </div>

      <CalendarDayDialog date={opened} params={filters} onClose={() => setOpened(null)} />
    </div>
  );
}
