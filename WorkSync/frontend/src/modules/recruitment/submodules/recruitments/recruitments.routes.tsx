import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Recruitments: /recruitment/recruitments. Opening a brand-new recruitment still starts from its Open Job. */
export const recruitmentsRoutes: RouteObject[] = [
  {
    path: 'recruitments',
    lazy: async () => ({ Component: (await import('./pages/RecruitmentsPage')).default }),
    handle: { crumb: 'Recruitments', to: '/recruitment/recruitments', permission: P.recruitment.view },
  },
];
