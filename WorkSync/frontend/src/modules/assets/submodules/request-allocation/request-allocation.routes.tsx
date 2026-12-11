import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Assets → Request and Allocation: /assets/request-allocation (My Assets, Asset Requests, Return Requests tabs; each tab needs its own permission). */
export const requestAllocationRoutes: RouteObject[] = [
  {
    path: 'request-allocation',
    lazy: async () => ({ Component: (await import('./pages/RequestAllocationPage')).default }),
    handle: { crumb: 'Request and Allocation', to: '/assets/request-allocation', permission: [P.myAsset.view, P.assetRequest.view, P.returnRequest.view] },
  },
];
