import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Attendance → Attendances (and My Attendances as its first tab): /attendance/attendances */
export const attendancesRoutes: RouteObject[] = [
  {
    path: 'attendances',
    lazy: async () => ({ Component: (await import('./pages/AttendancesPage')).default }),
    handle: { crumb: 'Attendances', to: '/attendance/attendances', permission: [P.myAttendance.view, P.attendance.view] },
  },
];
