import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Assets → Asset History: /assets/asset-history */
export const assetHistoryRoutes: RouteObject[] = [
  {
    path: 'asset-history',
    lazy: async () => ({ Component: (await import('./pages/AssetHistoryPage')).default }),
    handle: { crumb: 'Asset History', to: '/assets/asset-history', permission: P.assetHistory.view },
  },
];
