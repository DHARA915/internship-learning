import { Navigate, type RouteObject } from 'react-router';
import { assetListRoutes } from './submodules/assets/assets.routes';
import { requestAllocationRoutes } from './submodules/request-allocation/request-allocation.routes';
import { assetDashboardRoutes } from './submodules/dashboard/dashboard.routes';
import { assetHistoryRoutes } from './submodules/asset-history/asset-history.routes';
import { assetBatchRoutes } from './submodules/asset-batches/asset-batches.routes';

/** Assets module base route: /assets/*. Each submodule adds its own routes here as it is built. */
export const assetRoutes: RouteObject = {
  path: 'assets',
  handle: { crumb: 'Assets', to: '/assets/asset-list' },
  children: [
    { index: true, element: <Navigate to="asset-list" replace /> },
    ...assetDashboardRoutes,
    ...assetListRoutes,
    ...assetBatchRoutes,
    ...requestAllocationRoutes,
    ...assetHistoryRoutes,
  ],
};
