import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Assets → Assets: /assets/asset-list */
export const assetListRoutes: RouteObject[] = [
  {
    path: 'asset-list',
    lazy: async () => ({ Component: (await import('./pages/AssetsPage')).default }),
    handle: { crumb: 'Assets', to: '/assets/asset-list', permission: P.asset.view },
  },
];
