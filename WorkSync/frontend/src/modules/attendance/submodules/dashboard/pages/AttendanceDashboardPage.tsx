import { useMemo, useState } from 'react';
import { AlarmClock, CalendarCheck, CalendarOff, ClipboardCheck, ClockPlus, FileClock, LogIn, UserX, Users } from 'lucide-react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useAttendanceDashboard } from '@/hooks/queries/attendance/useAttendanceDashboard';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartCard, DashboardHeader, ListCard, SeriesChart, StatCard, chartColor } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { formatHoursMinutes } from '../../../shared/attendance.format';
import { leaveMarkLabel } from '../../../shared/leaveMark';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';

type View = 'own' | 'team';
const TAB_LABEL: Record<View, string> = { own: 'My Attendance', team: 'Team Attendance' };

/**
 * /attendance/dashboard (Horilla "Attendance Dashboard"): your own month, and for managers and HR the team's today and month,
 * what waits for a decision and the last two weeks. Employees see only their own; Super Admin only the company's.
 */
export default function AttendanceDashboardPage() {
  useDocumentTitle('Attendance Dashboard');
  const { scopeOf, employeeId } = usePermission();
  const mayTeam = ![null, 'own'].includes(scopeOf(P.attendanceDashboard.view));
  const mayOwn = employeeId !== null;
  const views: View[] = [...(mayOwn ? ['own' as const] : []), ...(mayTeam ? ['team' as const] : [])];
  const [chosen, setChosen] = useState<View>(views[0] ?? 'own');
  const view: View = views.includes(chosen) ? chosen : (views[0] ?? 'own');
  const { data, isPending, isError, error, refetch } = useAttendanceDashboard(view);
  useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.attendance.all);

  const trend = useMemo(() => (data?.trend ?? []).map((day) => ({
    date: day.date.slice(5), present: day.present, late: day.late, on_time: Math.max(0, day.present - day.late), hours: Math.round((day.worked_minutes / 60) * 10) / 10,
  })), [data]);

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isPending || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />;
  const team = data.view === 'team';
  const { today, month, pending } = data;

  return (
    <div>
      <DashboardHeader title="Attendance Dashboard" subtitle={`Today ${today.date}`} />
      {!team && today.my_leave && (
        <p className="mb-4 flex items-center gap-2 text-sm text-text-soft" role="status">You are on approved leave today: <Badge tone={STATE_TONE.leave}>{leaveMarkLabel(today.my_leave)}</Badge></p>
      )}
      {views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosen(tabValue as View)} className="mb-4">
          <TabsList look="sub" aria-label="Dashboard view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {team ? (
          <>
            <StatCard label="Present Today" value={`${today.present} / ${today.headcount}`} icon={Users} tone="green" hint="Checked in today" />
            <StatCard label="Late Today" value={today.late} icon={AlarmClock} tone="amber" hint="After shift start" />
            <StatCard label="Working Now" value={today.running} icon={LogIn} tone="blue" hint="Checked in, not out" />
            <StatCard label="Not Checked In" value={today.not_checked_in} icon={UserX} tone="red" hint="No check-in yet today, not on leave" />
            <StatCard label="On Leave Today" value={today.on_leave} icon={CalendarOff} tone="purple" hint="Approved leave covering today" to="/leave/dashboard" />
          </>
        ) : (
          <>
            <StatCard label="Days Worked" value={month.days} icon={CalendarCheck} tone="green" hint="This month" />
            <StatCard label="Hours Worked" value={formatHoursMinutes(month.worked_minutes)} icon={AlarmClock} tone="blue" hint="This month" />
            <StatCard label="Late Days" value={month.late_days} icon={UserX} tone="amber" hint="This month" />
            <StatCard label="Approved Overtime" value={formatHoursMinutes(month.approved_overtime_minutes)} icon={ClockPlus} tone="blue" hint="This month" />
          </>
        )}
        <StatCard label="Attendance Requests" value={pending.attendance_requests} icon={FileClock} tone="amber" hint={team ? 'Waiting for a decision' : 'Waiting for approval'} to={team ? '/attendance/attendance-requests?view=team' : '/attendance/attendance-requests'} />
        <StatCard label="Overtime Requests" value={pending.overtime_requests} icon={ClockPlus} tone="purple" hint={team ? 'Waiting for a decision' : 'Waiting for approval'} to={team ? '/attendance/attendance-requests?kind=overtime&view=team' : '/attendance/attendance-requests?kind=overtime'} />
        {team && <StatCard label="Pending Days" value={pending.to_validate} icon={ClipboardCheck} tone="blue" hint="Closed days waiting for confirmation" to="/attendance/attendances?pending=1" />}
        {team && <StatCard label="Approved Overtime" value={formatHoursMinutes(month.approved_overtime_minutes)} icon={ClockPlus} tone="blue" hint="This month" />}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title={team ? 'Attendance, last 14 days' : 'Hours worked, last 14 days'} subtitle={team ? 'On time and late check-ins per day' : 'Hours per day'}>
            <SeriesChart data={trend} xKey="date" type="bar" stacked={team}
              series={team ? [{ key: 'on_time', label: 'On time', color: chartColor(1) }, { key: 'late', label: 'Late', color: chartColor(2) }] : [{ key: 'hours', label: 'Hours', color: chartColor(1) }]} emptyText="No attendance in the last 14 days" />
          </ChartCard>
        </div>
        {team ? (
          <ListCard title="Late Today" subtitle="Longest delays first" count={today.late} isEmpty={today.late_people.length === 0} empty="Nobody is late today">
            <ul className="divide-y divide-border px-5 pb-3 text-sm">
              {today.late_people.map((person) => (
                <li key={person.badge_id} className="flex items-center justify-between py-2"><span>{person.name} <span className="text-xs text-text-soft">({person.badge_id})</span></span><span className="tabular-nums text-destructive">{formatHoursMinutes(person.late_minutes)}</span></li>
              ))}
            </ul>
          </ListCard>
        ) : (
          <ListCard title="This Month" subtitle={`${month.from} – ${month.to}`}>
            <ul className="divide-y divide-border px-5 pb-3 text-sm">
              <li className="flex justify-between py-2"><span>Early out days</span><span className="tabular-nums">{month.early_out_days}</span></li>
              <li className="flex justify-between py-2"><span>Short hours days</span><span className="tabular-nums">{month.short_days}</span></li>
              <li className="flex justify-between py-2"><span>Late days</span><span className="tabular-nums">{month.late_days}</span></li>
              <li className="flex justify-between py-2"><span>Full days (Confirmed)</span><span className="tabular-nums">{month.full_days}</span></li>
              <li className="flex justify-between py-2"><span>Half days (Confirmed)</span><span className="tabular-nums">{month.half_days}</span></li>
              <li className="flex justify-between py-2"><span>Absent days (Confirmed)</span><span className="tabular-nums">{month.absent_days}</span></li>
            </ul>
          </ListCard>
        )}
      </div>
    </div>
  );
}
