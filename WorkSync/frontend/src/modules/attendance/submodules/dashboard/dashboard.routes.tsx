import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Attendance → Dashboard: /attendance/dashboard */
export const attendanceDashboardRoutes: RouteObject[] = [
  {
    path: 'dashboard',
    lazy: async () => ({ Component: (await import('./pages/AttendanceDashboardPage')).default }),
    handle: { crumb: 'Dashboard', to: '/attendance/dashboard', permission: P.attendanceDashboard.view },
  },
];
