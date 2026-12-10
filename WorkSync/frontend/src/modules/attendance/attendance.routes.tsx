import { Navigate, type RouteObject } from 'react-router';
import { attendanceDashboardRoutes } from './submodules/dashboard/dashboard.routes';
import { attendancesRoutes } from './submodules/attendances/attendances.routes';
import { attendanceRequestRoutes } from './submodules/requests/requests.routes';
import { calendarRoutes } from './submodules/calendar/calendar.routes';
import { clockRoutes } from './submodules/clock/clock.routes';

/** Attendance module base route: /attendance/* (Horilla attendance submenu). */
export const attendanceRoutes: RouteObject = {
  path: 'attendance',
  handle: { crumb: 'Attendance', to: '/attendance/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    ...attendanceDashboardRoutes,
    ...attendancesRoutes,
    ...attendanceRequestRoutes,
    ...calendarRoutes,
    ...clockRoutes,
  ],
};
