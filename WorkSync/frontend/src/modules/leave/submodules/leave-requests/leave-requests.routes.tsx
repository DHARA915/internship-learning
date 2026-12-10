import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Leave Requests: /leave/leave-requests */
export const leaveRequestRoutes: RouteObject[] = [
  {
    path: 'leave-requests',
    lazy: async () => ({ Component: (await import('./pages/LeaveRequestsPage')).default }),
    handle: { crumb: 'Leave Requests', to: '/leave/leave-requests', permission: P.leaveRequest.view },
  },
];
