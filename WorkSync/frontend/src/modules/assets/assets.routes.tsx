import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Assets module base route: /assets/*. */
export const assetRoutes: RouteObject = {
  path: 'assets',
  handle: { crumb: 'Assets', to: '/assets/asset-list' },
  children: [
    { index: true, element: <Navigate to="asset-list" replace /> },
    // Assets → Dashboard: /assets/dashboard
    {
      path: 'dashboard',
      lazy: async () => ({ Component: (await import('./submodules/dashboard/pages/AssetDashboardPage')).default }),
      handle: { crumb: 'Dashboard', to: '/assets/dashboard', permission: P.assetDashboard.view },
    },
    // Assets → Assets: /assets/asset-list
    {
      path: 'asset-list',
      lazy: async () => ({ Component: (await import('./submodules/assets/pages/AssetsPage')).default }),
      handle: { crumb: 'Assets', to: '/assets/asset-list', permission: P.asset.view },
    },
    // Assets → Asset Batches: /assets/asset-batches
    {
      path: 'asset-batches',
      lazy: async () => ({ Component: (await import('./submodules/asset-batches/pages/AssetBatchesPage')).default }),
      handle: { crumb: 'Asset Batches', to: '/assets/asset-batches', permission: P.assetBatch.view },
    },
    // Assets → Request and Allocation: /assets/request-allocation (My Assets, Asset Requests, Return Requests tabs; each tab needs its own permission).
    {
      path: 'request-allocation',
      lazy: async () => ({ Component: (await import('./submodules/request-allocation/pages/RequestAllocationPage')).default }),
      handle: { crumb: 'Request and Allocation', to: '/assets/request-allocation', permission: [P.myAsset.view, P.assetRequest.view, P.returnRequest.view] },
    },
    // Assets → Asset History: /assets/asset-history
    {
      path: 'asset-history',
      lazy: async () => ({ Component: (await import('./submodules/asset-history/pages/AssetHistoryPage')).default }),
      handle: { crumb: 'Asset History', to: '/assets/asset-history', permission: P.assetHistory.view },
    },
  ],
};
