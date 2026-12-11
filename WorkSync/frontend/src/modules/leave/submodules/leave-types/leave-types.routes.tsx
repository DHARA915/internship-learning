import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Leave Types: /leave/leave-types */
export const leaveTypeRoutes: RouteObject[] = [
  {
    path: 'leave-types',
    lazy: async () => ({ Component: (await import('./pages/LeaveTypesPage')).default }),
    handle: { crumb: 'Leave Types', to: '/leave/leave-types', permission: P.leaveType.view },
  },
];
