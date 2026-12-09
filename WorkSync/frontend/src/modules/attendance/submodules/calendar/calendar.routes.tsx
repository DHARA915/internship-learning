import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Attendance → Calendar: /attendance/calendar (Confirmed days only, scoped by the calendar permission). */
export const calendarRoutes: RouteObject[] = [
  {
    path: 'calendar',
    lazy: async () => ({ Component: (await import('./pages/AttendanceCalendarPage')).default }),
    handle: { crumb: 'Calendar', to: '/attendance/calendar', permission: P.attendanceCalendar.view },
  },
];
