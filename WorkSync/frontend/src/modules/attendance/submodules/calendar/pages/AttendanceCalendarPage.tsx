import { useMemo, useState } from 'react';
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
import { MonthGrid, MonthPicker, monthTitle, useMonthCalendar } from '@/components/common/calendar';
import { EmptyState } from '@/components/common/EmptyState';
import { CREDIT_LABEL, formatHoursMinutes } from '../../../shared/attendance.format';
import { lookupsForView } from '@/utils/people';
import { PageTitle } from '@/components/common/PageTitle';
import { STATE_LOOK } from '@/components/common/stateColors';
import { leaveMarkLabel } from '../../../shared/leaveMark';
import { CalendarDayDialog } from '../components/CalendarDayDialog';
import type { CalendarDay, CalendarView } from '../types/calendar.types';
import { useListValue } from '@/hooks/store/useListValue';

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
  const listKey = embedded ? `attendance.calendar.profile.${profileOf}` : 'attendance.calendar';
  const [chosenView, setChosenView] = useListValue<CalendarView>(listKey, 'tab', views[0] ?? 'own');
  const view: CalendarView = views.includes(chosenView) ? chosenView : (views[0] ?? 'own');
  const { calendar, month, goTo, onDatesSet } = useMonthCalendar();
  const [chosenEmployee, setEmployee] = useListValue<string>(listKey, 'employee', '');
  const employee = pinned !== undefined ? String(pinned) : chosenEmployee;
  const [department, setDepartment] = useListValue<string>(listKey, 'department', '');
  // Employee and Department narrow the same list, so only one can be chosen at a time.
  const chooseEmployee = (value: string) => { setEmployee(value); if (value) setDepartment(''); };
  const chooseDepartment = (value: string) => { setDepartment(value); if (value) setEmployee(''); };
  const [opened, setOpened] = useState<string | null>(null);

  const team = view === 'team';
  const filters = useMemo(() => ({ view, ...(team && employee && { employee_id: employee }), ...(team && department && { department_id: department }) }), [view, team, employee, department]);
  const { data, isError, error, refetch } = useAttendanceCalendar({ month, ...filters }, views.length > 0);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);
  const { data: scoped } = useScopedLookups(team ? P.attendanceCalendar.view : undefined);
  const lookups = lookupsForView(scoped, team, employeeId);

  const totals = useMemo(() => (data?.days ?? []).reduce((sum, day) => ({ days: sum.days + day.confirmed, minutes: sum.minutes + day.worked_minutes, credit: sum.credit + day.credit_days, overtime: sum.overtime + day.approved_overtime_minutes }), { days: 0, minutes: 0, credit: 0, overtime: 0 }), [data]);
  // One person's days show their times; several people on one date show how many were confirmed.
  const onePerson = !team || !!employee;

  // Only approved overtime is ever counted here, so the line just says "Overtime" (in blue, apart from the green of a Confirmed day).
  // Approved leave from Leave gets its own line in the leave colour: one person's leave by name, a team cell as a count.
  const cellText = (day: CalendarDay) => {
    const overtime = day.approved_overtime_minutes > 0 ? `Overtime ${formatHoursMinutes(day.approved_overtime_minutes)}` : null;
    const leave = onePerson ? (day.leave ? leaveMarkLabel(day.leave) : null) : (day.on_leave > 0 ? `${day.on_leave} on leave` : null);
    if (day.confirmed === 0) return { main: leave ?? '-', short: null, sub: null, overtime: null, leave: null, leaveOnly: true };
    return onePerson
      ? { main: `${day.check_in_time ?? '-'} – ${day.check_out_time ?? '-'}`, short: null, sub: `${formatHoursMinutes(day.worked_minutes)} worked${day.day_credit ? ` · ${CREDIT_LABEL[day.day_credit]}` : ''}`, overtime, leave, leaveOnly: false }
      : { main: `${day.confirmed} confirmed`, short: `${day.confirmed} day${day.confirmed === 1 ? '' : 's'}`, sub: `${formatHoursMinutes(day.worked_minutes)} worked`, overtime, leave, leaveOnly: false };
  };

  // One person's Half Day is amber (the Half Day badge colour), a leave-only day indigo, a full day green: a half day is seen at a glance.
  const dayTone = (day: CalendarDay) => (day.confirmed === 0 ? 'leave' : day.day_credit === 'half' ? 'pending' : 'confirmed');
  const renderDay = (day: CalendarDay) => {
    const text = cellText(day);
    return (
      <>
        <span className={cn('truncate font-medium tabular-nums', text.leaveOnly && STATE_LOOK.leave.text, text.short && 'max-md:hidden')}>{text.main}</span>
        {/* "confirmed" is wider than a phone's cell: there a team's day says "27 days" (the line above the calendar counts the same Confirmed days). */}
        {text.short && <span aria-hidden className="font-medium tabular-nums md:hidden">{text.short}</span>}
        {text.sub && <span className="truncate text-[11px] opacity-80 tabular-nums">{text.sub}</span>}
        {text.overtime && <span className={cn('truncate text-[11px] font-semibold', STATE_LOOK.overtime.text)}>{text.overtime}</span>}
        {text.leave && <span className={cn('truncate text-[11px] font-semibold', STATE_LOOK.leave.text)}>{text.leave}</span>}
      </>
    );
  };
  const dayLabel = (day: CalendarDay) => {
    const text = cellText(day);
    return `${text.main}${text.sub ? `, ${text.sub}` : ''}${text.overtime ? `, ${text.overtime}` : ''}${text.leave ? `, ${text.leave}` : ''}`;
  };
  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  return (
    <div>
      {!embedded && <PageTitle value="Attendance Calendar" />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          {!embedded && <h1 className="text-lg font-semibold">Attendance Calendar</h1>}
          <p className="mt-0.5 text-xs text-text-soft">Only Confirmed days are shown, plus approved leave. A Pending day appears here once a manager or HR confirms it.</p>
        </div>
        <MonthPicker month={month} onGo={goTo} />
      </div>

      {views.length > 1 && pinned === undefined && (
        <Tabs value={view} onValueChange={(tabValue) => { setChosenView(tabValue as CalendarView); setEmployee(''); setDepartment(''); }} className="mb-3">
          <TabsList look="sub" aria-label="Calendar view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}

      {team && pinned === undefined && (
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <FormField type="select" name="employee" id="cal-employee" label="Employee" value={employee} className="w-[240px] max-md:w-[calc(50%-6px)]" placeholder="Everyone"
            options={(lookups?.employees ?? []).map((person) => ({ value: String(person.id), label: person.name }))} onChange={chooseEmployee} />
          <FormField type="select" name="department" id="cal-department" label="Department" value={department} className="w-[220px] max-md:w-[calc(50%-6px)]" placeholder="All departments"
            options={(lookups?.departments ?? []).map((item) => ({ value: String(item.id), label: item.name }))} onChange={chooseDepartment} />
          {(employee || department) && <Button variant="link" className="text-xs" onClick={() => { setEmployee(''); setDepartment(''); }}>Clear filters</Button>}
        </div>
      )}

      <div className="rounded-md bg-card p-3 shadow-card max-md:p-2">
        <p className="mb-3 text-sm text-text-soft" data-testid="calendar-totals">
          <strong className="text-foreground">{totals.days}</strong> Confirmed day{totals.days === 1 ? '' : 's'} · <strong className="text-foreground">{totals.credit}</strong> day{totals.credit === 1 ? '' : 's'} counted (Full 1, Half ½) · <strong className="text-foreground">{formatHoursMinutes(totals.minutes)}</strong> worked{totals.overtime > 0 && <> · <span className={cn('font-semibold', STATE_LOOK.overtime.text)}>Overtime {formatHoursMinutes(totals.overtime)}</span></>} in {monthTitle(month)}
        </p>
        <p className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-soft" aria-label="Colours">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn('size-2 rounded-full', STATE_LOOK.confirmed.dot)} />Full Day</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn('size-2 rounded-full', STATE_LOOK.pending.dot)} />Half Day</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn('size-2 rounded-full', STATE_LOOK.leave.dot)} />On leave</span>
        </p>
        <MonthGrid calendar={calendar} days={data?.days ?? []} renderDay={renderDay} label={dayLabel} tone={dayTone} onOpenDay={setOpened} onDatesSet={onDatesSet} />
      </div>

      <CalendarDayDialog date={opened} params={filters} onClose={() => setOpened(null)} />
    </div>
  );
}
