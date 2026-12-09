import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Attendance → Check-in / Check-out (Horilla "Check-in / Check-out Log"): /attendance/check-in-check-out */
export const clockRoutes: RouteObject[] = [
  {
    path: 'check-in-check-out',
    lazy: async () => ({ Component: (await import('./pages/ActivityLogPage')).default }),
    handle: { crumb: 'Check-in / Check-out', to: '/attendance/check-in-check-out', permission: P.attendanceActivity.view },
  },
];
