import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → My Leave Requests: /leave/my-leave-requests */
export const myLeaveRequestRoutes: RouteObject[] = [
  {
    path: 'my-leave-requests',
    lazy: async () => ({ Component: (await import('./pages/MyLeaveRequestsPage')).default }),
    handle: { crumb: 'My Leave Requests', to: '/leave/my-leave-requests', permission: P.myLeaveRequest.view },
  },
];
