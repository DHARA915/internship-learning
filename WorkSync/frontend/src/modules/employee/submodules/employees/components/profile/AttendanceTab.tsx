import { lazy, Suspense, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermission } from '@/hooks/auth/usePermission';
import { ATTENDANCE_SUBS, type AttendanceSub } from '../../constants/attendanceTab';

// The Attendance module's own pages, loaded when the tab is opened (the module also reads from Employee, so it is not imported up front).
const AttendancesPage = lazy(() => import('@/modules/attendance/submodules/attendances/pages/AttendancesPage'));
const AttendanceRequestsPage = lazy(() => import('@/modules/attendance/submodules/requests/pages/AttendanceRequestsPage'));
const AttendanceCalendarPage = lazy(() => import('@/modules/attendance/submodules/calendar/pages/AttendanceCalendarPage'));
const ActivityLogPage = lazy(() => import('@/modules/attendance/submodules/clock/pages/ActivityLogPage'));

/**
 * Employee profile → Attendance (Horilla): the Attendance module for this employee. It is the same Attendances, Attendance Requests,
 * Calendar and Check-in / Check-out Log as in the Attendance menu, limited to this employee, so what you may see, confirm, request, approve or delete follows your
 * permissions and how far each reaches (all, your team, or only you). On your own profile it works exactly like the module's pages.
 */
export function AttendanceTab({ employeeId }: { employeeId: number }) {
  const { reaches } = usePermission();
  const subs = ATTENDANCE_SUBS.filter((sub) => sub.permissions.some((permission) => reaches(permission, employeeId)));
  const [chosen, setChosen] = useState<AttendanceSub>();
  const sub = subs.find((candidate) => candidate.id === chosen)?.id ?? subs[0]?.id;
  if (!sub) return null;
  return (
    <Tabs value={sub} onValueChange={(value) => setChosen(value as AttendanceSub)} className="space-y-4">
      <TabsList look="sub" aria-label="Sections">
        {subs.map((candidate) => <TabsTrigger key={candidate.id} value={candidate.id} look="sub">{candidate.label}</TabsTrigger>)}
      </TabsList>
      {/* Only the open section is mounted: a section never loads before it is opened. */}
      <TabsContent value={sub}>
        <Suspense fallback={<p className="text-sm text-text-soft">Loading…</p>}>
          {sub === 'attendances' && <AttendancesPage employeeId={employeeId} />}
          {sub === 'requests' && <AttendanceRequestsPage employeeId={employeeId} />}
          {sub === 'calendar' && <AttendanceCalendarPage employeeId={employeeId} />}
          {sub === 'log' && <ActivityLogPage employeeId={employeeId} />}
        </Suspense>
      </TabsContent>
    </Tabs>
  );
}
