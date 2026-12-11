import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type LeaveSub = 'requests' | 'balance' | 'calendar';

/**
 * The sections of the profile's Leave tab: the Leave module's own pages (leave requests, balance and calendar), limited to this employee. A section shows
 * when the viewer holds any of its permissions for this employee ("My" permissions only reach your own profile, the others as far as their scope).
 */
export const LEAVE_SUBS: { id: LeaveSub; label: string; permissions: string[] }[] = [
  { id: 'requests', label: 'Leave Requests', permissions: [P.myLeaveRequest.view, P.leaveRequest.view] },
  { id: 'balance', label: 'Leave Balance', permissions: [P.leaveBalance.view] },
  { id: 'calendar', label: 'Calendar', permissions: [P.leaveCalendar.view] },
];
/** Any of these opens the tab. */
export const LEAVE_TAB_PERMISSIONS = [...new Set(LEAVE_SUBS.flatMap((sub) => sub.permissions))];
