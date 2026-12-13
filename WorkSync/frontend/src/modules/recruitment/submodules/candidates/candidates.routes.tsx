import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Candidates: /recruitment/candidates */
export const candidateRoutes: RouteObject[] = [
  {
    path: 'candidates',
    lazy: async () => ({ Component: (await import('./pages/CandidatesPage')).default }),
    handle: { crumb: 'Candidates', to: '/recruitment/candidates', permission: P.candidate.view },
  },
];
