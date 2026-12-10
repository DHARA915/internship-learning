import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Attendance → Attendance Requests (corrections and overtime): /attendance/attendance-requests */
export const attendanceRequestRoutes: RouteObject[] = [
  {
    path: 'attendance-requests',
    lazy: async () => ({ Component: (await import('./pages/AttendanceRequestsPage')).default }),
    handle: { crumb: 'Attendance Requests', to: '/attendance/attendance-requests', permission: P.attendanceRequest.view },
  },
];
