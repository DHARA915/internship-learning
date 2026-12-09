import { Navigate, type RouteObject } from 'react-router';
import { clockRoutes } from './submodules/clock/clock.routes';

/** Attendance module base route: /attendance/* (Horilla attendance submenu). Submodules not built yet are not routed. */
export const attendanceRoutes: RouteObject = {
  path: 'attendance',
  handle: { crumb: 'Attendance', to: '/attendance/check-in-check-out' },
  children: [
    { index: true, element: <Navigate to="check-in-check-out" replace /> },
    ...clockRoutes,
  ],
};
