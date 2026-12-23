import { useMemo, useState } from 'react';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useLeaveCalendar } from '@/hooks/queries/leave/useLeaveCalendar';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { cn } from '@/lib/cn';
import { lookupsForView } from '@/utils/people';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormField } from '@/components/common/form-field';
import { EmptyState } from '@/components/common/EmptyState';
import { STATE_LOOK } from '@/components/common/stateColors';
import { MonthGrid, MonthPicker, monthTitle, useMonthCalendar, type CellTone } from '@/components/common/calendar';
import { PageTitle } from '@/components/common/PageTitle';
import { LeaveCalendarDayDialog } from '../components/LeaveCalendarDayDialog';
import { cellLines } from '../constants/leaveCalendar.format';
import type { CalendarView, LeaveCalendarDay } from '../types/leaveCalendar.types';
import { useListValue } from '@/hooks/store/useListValue';

const TAB_LABEL: Record<CalendarView, string> = { own: 'My Calendar', team: 'Team Calendar' };

/**
 * /leave/calendar: a month, day by day, with approved leave (indigo), leave still waiting for a decision (amber), company holidays (pink) and weekly offs (grey).
 * "My Calendar" is your own leave; "Team Calendar" is the people your scope reaches (without you), with an Employee and a Department filter.
 * An employee sees their own; a manager the team; HR everyone. Click a day to see who is on leave. Built on the same common calendar as Attendance.
 */
export default function LeaveCalendarPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  const { scopeOf, employeeId, reaches, isSelf } = usePermission();
  // Inside an employee's profile: your own profile works exactly like this page; someone else's shows only that employee (when your scope reaches them).
  const embedded = profileOf !== undefined;
  const pinned = embedded && !isSelf(profileOf) ? profileOf : undefined;
  const mayOwn = pinned === undefined && employeeId !== null;
  const mayTeam = pinned !== undefined ? reaches(P.leaveCalendar.view, pinned) : ![null, 'own'].includes(scopeOf(P.leaveCalendar.view));
  const views: CalendarView[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const listKey = embedded ? `leave.calendar.profile.${profileOf}` : 'leave.calendar';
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
  const { data, isError, error, refetch } = useLeaveCalendar({ month, ...filters }, views.length > 0);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.leave.all);
  const { data: scoped } = useScopedLookups(team ? P.leaveCalendar.view : undefined);
  const lookups = lookupsForView(scoped, team, employeeId);

  // One person's days name their leave; several people on one date show how many are on leave.
  const onePerson = !team || !!employee;
  const days = useMemo(() => data?.days ?? [], [data]);
  // One person's days count that person's leave; a team's days count people (so a day with three people is three person-days).
  const totals = useMemo(() => days.reduce((sum, day) => ({
    approved: sum.approved + (onePerson ? Number(day.leave?.status === 'approved') : day.on_leave),
    waiting: sum.waiting + (onePerson ? Number(day.leave?.status === 'requested') : day.waiting),
    holidays: sum.holidays + day.holidays.length,
  }), { approved: 0, waiting: 0, holidays: 0 }), [days, onePerson]);

  const toneOf = (day: LeaveCalendarDay): CellTone => {
    if (onePerson ? day.leave?.status === 'approved' : day.on_leave > 0) return 'leave';
    if (onePerson ? day.leave?.status === 'requested' : day.waiting > 0) return 'pending';
    // A holiday is pink, a plain weekly off grey (a holiday that falls on a weekly off stays pink).
    return day.holidays.length > 0 ? 'holiday' : 'muted';
  };
  const renderDay = (day: LeaveCalendarDay) => {
    const lines = cellLines(day, onePerson);
    return (
      <>
        {lines.leave.map((line) => <span key={line} className="truncate font-medium">{line}</span>)}
        {lines.note.map((line) => <span key={line} className={cn('truncate text-[11px]', lines.leave.length ? 'opacity-80' : 'font-medium text-text-soft')}>{line}</span>)}
      </>
    );
  };
  const labelOf = (day: LeaveCalendarDay) => { const lines = cellLines(day, onePerson); return [...lines.leave, ...lines.note].join(', '); };

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  return (
    <div>
      {!embedded && <PageTitle value="Leave Calendar" />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          {!embedded && <h1 className="text-lg font-semibold">Leave Calendar</h1>}
          <p className="mt-0.5 text-xs text-text-soft">Approved leave, leave waiting for a decision, company holidays (pink) and weekly offs (grey).</p>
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
          <FormField type="select" name="employee" id="leave-cal-employee" label="Employee" value={employee} className="w-[240px] max-md:w-[calc(50%-6px)]" placeholder="Everyone"
            options={(lookups?.employees ?? []).map((person) => ({ value: String(person.id), label: person.name }))} onChange={chooseEmployee} />
          <FormField type="select" name="department" id="leave-cal-department" label="Department" value={department} className="w-[220px] max-md:w-[calc(50%-6px)]" placeholder="All departments"
            options={(lookups?.departments ?? []).map((item) => ({ value: String(item.id), label: item.name }))} onChange={chooseDepartment} />
          {(employee || department) && <Button variant="link" className="text-xs" onClick={() => { setEmployee(''); setDepartment(''); }}>Clear filters</Button>}
        </div>
      )}

      <div className="rounded-md bg-card p-3 shadow-card max-md:p-2">
        <p className="mb-3 text-sm text-text-soft" data-testid="calendar-totals">
          <strong className={cn(STATE_LOOK.leave.text)}>{totals.approved}</strong> {onePerson ? 'day' : 'person-day'}{totals.approved === 1 ? '' : 's'} of approved leave · <strong className={cn(STATE_LOOK.pending.text)}>{totals.waiting}</strong> waiting for a decision · <strong className="text-foreground">{totals.holidays}</strong> holiday{totals.holidays === 1 ? '' : 's'} in {monthTitle(month)}
        </p>
        <MonthGrid calendar={calendar} days={days} renderDay={renderDay} label={labelOf} tone={toneOf} onOpenDay={setOpened} onDatesSet={onDatesSet} />
      </div>

      <LeaveCalendarDayDialog date={opened} params={filters} onClose={() => setOpened(null)} />
    </div>
  );
}
