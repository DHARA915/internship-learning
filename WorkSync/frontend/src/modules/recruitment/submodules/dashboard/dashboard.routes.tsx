import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Dashboard: /recruitment/dashboard */
export const recruitmentDashboardRoutes: RouteObject[] = [
  {
    path: 'dashboard',
    lazy: async () => ({ Component: (await import('./pages/RecruitmentDashboardPage')).default }),
    handle: { crumb: 'Dashboard', to: '/recruitment/dashboard', permission: P.recruitmentDashboard.view },
  },
];
