import { lazy, Suspense, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermission } from '@/hooks/auth/usePermission';
import { LEAVE_SUBS, type LeaveSub } from '../../constants/leaveTab';

// The Leave module's own pages, loaded when the tab is opened (the module also reads from Employee, so it is not imported up front).
const MyLeaveRequestsPage = lazy(() => import('@/modules/leave/submodules/my-leave-requests/pages/MyLeaveRequestsPage'));
const LeaveRequestsPage = lazy(() => import('@/modules/leave/submodules/leave-requests/pages/LeaveRequestsPage'));
const LeaveBalancePage = lazy(() => import('@/modules/leave/submodules/leave-balance/pages/LeaveBalancePage'));
const LeaveCalendarPage = lazy(() => import('@/modules/leave/submodules/calendar/pages/LeaveCalendarPage'));

/**
 * Employee profile → Leave: the Leave module for this employee. It is the same My Leave Requests / Leave Requests, Leave Balance and Calendar as in the
 * Leave menu, limited to this employee, so what you may see, apply for, approve, reject or cancel follows your permissions and how far each reaches (all,
 * your team, or only you). On your own profile it works exactly like the module's own pages.
 */
export function LeaveTab({ employeeId }: { employeeId: number }) {
  const { reaches, isSelf } = usePermission();
  const subs = LEAVE_SUBS.filter((sub) => sub.permissions.some((permission) => reaches(permission, employeeId)));
  const [chosen, setChosen] = useState<LeaveSub>();
  const sub = subs.find((candidate) => candidate.id === chosen)?.id ?? subs[0]?.id;
  if (!sub) return null;
  return (
    <Tabs value={sub} onValueChange={(value) => setChosen(value as LeaveSub)} className="space-y-4">
      <TabsList look="sub" aria-label="Sections">
        {subs.map((candidate) => <TabsTrigger key={candidate.id} value={candidate.id} look="sub">{candidate.label}</TabsTrigger>)}
      </TabsList>
      {/* Only the open section is mounted: a section never loads before it is opened. */}
      <TabsContent value={sub}>
        <Suspense fallback={<p className="text-sm text-text-soft">Loading…</p>}>
          {/* Your own requests are managed in My Leave Requests; somebody else's are decided in Leave Requests. */}
          {sub === 'requests' && (isSelf(employeeId) ? <MyLeaveRequestsPage employeeId={employeeId} /> : <LeaveRequestsPage employeeId={employeeId} />)}
          {sub === 'balance' && <LeaveBalancePage employeeId={employeeId} />}
          {sub === 'calendar' && <LeaveCalendarPage employeeId={employeeId} />}
        </Suspense>
      </TabsContent>
    </Tabs>
  );
}
