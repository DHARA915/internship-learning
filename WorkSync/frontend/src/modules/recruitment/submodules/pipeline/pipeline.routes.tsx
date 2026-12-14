import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Pipeline board: /recruitment/pipeline */
export const pipelineRoutes: RouteObject[] = [
  {
    path: 'pipeline',
    lazy: async () => ({ Component: (await import('./pages/PipelinePage')).default }),
    handle: { crumb: 'Recruitment Pipeline', to: '/recruitment/pipeline', permission: P.recruitmentPipeline.view },
  },
];
