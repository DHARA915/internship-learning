import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Open Jobs: /recruitment/open-jobs */
export const openJobRoutes: RouteObject[] = [
  {
    path: 'open-jobs',
    lazy: async () => ({ Component: (await import('./pages/OpenJobsPage')).default }),
    handle: { crumb: 'Open Jobs', to: '/recruitment/open-jobs', permission: P.openJob.view },
  },
];
