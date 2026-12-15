import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P, type PermissionReq } from '@/hooks/auth/usePermission';
import { configurationRoutes } from './submodules/configuration/configuration.routes';
import { skillZoneRoutes } from './submodules/skill-zone/skill-zone.routes';
import { openJobRoutes } from './submodules/open-jobs/open-jobs.routes';
import { recruitmentsRoutes } from './submodules/recruitments/recruitments.routes';
import { candidateRoutes } from './submodules/candidates/candidates.routes';
import { pipelineRoutes } from './submodules/pipeline/pipeline.routes';
import { interviewRoutes } from './submodules/interviews/interviews.routes';

/** A page whose submodule is not built yet: a placeholder, guarded by the permission it will use. */
const comingSoon = (path: string, crumb: string, permission: PermissionReq): RouteObject => ({
  path, handle: { crumb, to: `/recruitment/${path}`, permission }, lazy: async () => ({ Component: (await import('@/components/common/ComingSoonPage')).default }),
});

/** Recruitment module base route: /recruitment/*. Each submodule replaces its placeholder with its own routes as it is built. */
export const recruitmentRoutes: RouteObject = {
  path: 'recruitment',
  handle: { crumb: 'Recruitment', to: '/recruitment/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    comingSoon('dashboard', 'Dashboard', P.recruitmentDashboard.view),
    comingSoon('open-recruitments', 'Open Recruitments', P.openRecruitment.view),
    ...openJobRoutes,
    ...recruitmentsRoutes,
    ...candidateRoutes,
    ...pipelineRoutes,
    ...interviewRoutes,
    ...skillZoneRoutes,
    ...configurationRoutes,
  ],
};
