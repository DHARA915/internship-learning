import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Assets → Dashboard: /assets/dashboard */
export const assetDashboardRoutes: RouteObject[] = [
  {
    path: 'dashboard',
    lazy: async () => ({ Component: (await import('./pages/AssetDashboardPage')).default }),
    handle: { crumb: 'Dashboard', to: '/assets/dashboard', permission: P.assetDashboard.view },
  },
];
