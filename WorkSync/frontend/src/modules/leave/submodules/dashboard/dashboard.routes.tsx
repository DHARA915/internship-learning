import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Dashboard: /leave/dashboard */
export const leaveDashboardRoutes: RouteObject[] = [
  {
    path: 'dashboard',
    lazy: async () => ({ Component: (await import('./pages/LeaveDashboardPage')).default }),
    handle: { crumb: 'Dashboard', to: '/leave/dashboard', permission: P.leaveDashboard.view },
  },
];
