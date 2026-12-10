import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export type AttendanceSub = 'attendances' | 'requests' | 'calendar' | 'log';

/**
 * The sections of the profile's Attendance tab: the Attendance module's own pages (Attendances, Requests, Calendar and the Check-in / Check-out Log), limited to this employee. A section shows when the
 * viewer holds any of its permissions for this employee ("My" permissions only reach your own profile, the others as far as their scope).
 */
export const ATTENDANCE_SUBS: { id: AttendanceSub; label: string; permissions: string[] }[] = [
  { id: 'attendances', label: 'Attendances', permissions: [P.myAttendance.view, P.attendance.view] },
  { id: 'requests', label: 'Attendance Requests', permissions: [P.attendanceRequest.view] },
  { id: 'calendar', label: 'Calendar', permissions: [P.attendanceCalendar.view] },
  { id: 'log', label: 'Check-in / Check-out', permissions: [P.attendanceActivity.view] },
];
/** Any of these opens the tab. */
export const ATTENDANCE_TAB_PERMISSIONS = [...new Set(ATTENDANCE_SUBS.flatMap((sub) => sub.permissions))];
