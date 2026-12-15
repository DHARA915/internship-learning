import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Interviews: /recruitment/interviews. HR sees every interview; a panelist sees only their own. */
export const interviewRoutes: RouteObject[] = [
  {
    path: 'interviews',
    lazy: async () => ({ Component: (await import('./pages/InterviewsPage')).default }),
    handle: { crumb: 'Interviews', to: '/recruitment/interviews', permission: P.interview.view },
  },
];
