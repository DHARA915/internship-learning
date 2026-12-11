import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Assets → Asset Batches: /assets/asset-batches */
export const assetBatchRoutes: RouteObject[] = [
  {
    path: 'asset-batches',
    lazy: async () => ({ Component: (await import('./pages/AssetBatchesPage')).default }),
    handle: { crumb: 'Asset Batches', to: '/assets/asset-batches', permission: P.assetBatch.view },
  },
];
