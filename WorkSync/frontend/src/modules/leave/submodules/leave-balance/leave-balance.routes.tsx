import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Leave Balance: /leave/leave-balance */
export const leaveBalanceRoutes: RouteObject[] = [
  {
    path: 'leave-balance',
    lazy: async () => ({ Component: (await import('./pages/LeaveBalancePage')).default }),
    handle: { crumb: 'Leave Balance', to: '/leave/leave-balance', permission: P.leaveBalance.view },
  },
];
