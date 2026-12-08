import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Employee → Dashboard (Horilla "employee/dashboard"). */
export const dashboardRoutes: RouteObject[] = [
  {
    path: 'dashboard',
    handle: { crumb: 'Dashboard', permission: P.dashboard.view },
    lazy: async () => ({ Component: (await import('./pages/EmployeeDashboardPage')).default }),
  },
];
