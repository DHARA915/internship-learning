import { Navigate, type RouteObject } from 'react-router';
import { assetBatchRoutes } from './submodules/asset-batches/asset-batches.routes';

/** Assets module base route: /assets/*. Each submodule adds its own routes here as it is built. */
export const assetRoutes: RouteObject = {
  path: 'assets',
  handle: { crumb: 'Assets', to: '/assets/asset-batches' },
  children: [
    { index: true, element: <Navigate to="asset-batches" replace /> },
    ...assetBatchRoutes,
  ],
};
