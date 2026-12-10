import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Restricted Leave: /leave/restricted-leave */
export const restrictedLeaveRoutes: RouteObject[] = [
  {
    path: 'restricted-leave',
    lazy: async () => ({ Component: (await import('./pages/RestrictedLeavePage')).default }),
    handle: { crumb: 'Restricted Leave', to: '/leave/restricted-leave', permission: P.restrictedPeriod.view },
  },
];
