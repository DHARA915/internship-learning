import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Company Leaves: /leave/company-leaves */
export const companyLeaveRoutes: RouteObject[] = [
  {
    path: 'company-leaves',
    lazy: async () => ({ Component: (await import('./pages/CompanyLeavesPage')).default }),
    handle: { crumb: 'Company Leaves', to: '/leave/company-leaves', permission: P.companyLeave.view },
  },
];
