import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Assigned Leave (HR and admin): /leave/assigned-leave */
export const assignedLeaveRoutes: RouteObject[] = [
  {
    path: 'assigned-leave',
    lazy: async () => ({ Component: (await import('./pages/AssignedLeavePage')).default }),
    handle: { crumb: 'Assigned Leave', to: '/leave/assigned-leave', permission: P.assignedLeave.view },
  },
];
