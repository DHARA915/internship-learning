import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Attendance module base route: /attendance/* (Horilla attendance submenu). */
export const attendanceRoutes: RouteObject = {
  path: 'attendance',
  handle: { crumb: 'Attendance', to: '/attendance/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    // Attendance → Dashboard: /attendance/dashboard
    {
      path: 'dashboard',
      lazy: async () => ({ Component: (await import('./submodules/dashboard/pages/AttendanceDashboardPage')).default }),
      handle: { crumb: 'Dashboard', to: '/attendance/dashboard', permission: P.attendanceDashboard.view },
    },
    // Attendance → Attendances (and My Attendances as its first tab): /attendance/attendances
    {
      path: 'attendances',
      lazy: async () => ({ Component: (await import('./submodules/attendances/pages/AttendancesPage')).default }),
      handle: { crumb: 'Attendances', to: '/attendance/attendances', permission: [P.myAttendance.view, P.attendance.view] },
    },
    // Attendance → Attendance Requests (corrections and overtime): /attendance/attendance-requests
    {
      path: 'attendance-requests',
      lazy: async () => ({ Component: (await import('./submodules/requests/pages/AttendanceRequestsPage')).default }),
      handle: { crumb: 'Attendance Requests', to: '/attendance/attendance-requests', permission: P.attendanceRequest.view },
    },
    // Attendance → Calendar: /attendance/calendar (Confirmed days only, scoped by the calendar permission).
    {
      path: 'calendar',
      lazy: async () => ({ Component: (await import('./submodules/calendar/pages/AttendanceCalendarPage')).default }),
      handle: { crumb: 'Calendar', to: '/attendance/calendar', permission: P.attendanceCalendar.view },
    },
    // Attendance → Check-in / Check-out (Horilla "Check-in / Check-out Log"): /attendance/check-in-check-out
    {
      path: 'check-in-check-out',
      lazy: async () => ({ Component: (await import('./submodules/clock/pages/ActivityLogPage')).default }),
      handle: { crumb: 'Check-in / Check-out', to: '/attendance/check-in-check-out', permission: P.attendanceActivity.view },
    },
  ],
};
