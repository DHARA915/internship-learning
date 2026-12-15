import { Navigate, type RouteObject } from 'react-router';
import { recruitmentDashboardRoutes } from './submodules/dashboard/dashboard.routes';
import { configurationRoutes } from './submodules/configuration/configuration.routes';
import { skillZoneRoutes } from './submodules/skill-zone/skill-zone.routes';
import { openJobRoutes } from './submodules/open-jobs/open-jobs.routes';
import { recruitmentsRoutes } from './submodules/recruitments/recruitments.routes';
import { candidateRoutes } from './submodules/candidates/candidates.routes';
import { pipelineRoutes } from './submodules/pipeline/pipeline.routes';
import { interviewRoutes } from './submodules/interviews/interviews.routes';

/** Recruitment module base route: /recruitment/*. Each submodule brings its own routes. */
export const recruitmentRoutes: RouteObject = {
  path: 'recruitment',
  handle: { crumb: 'Recruitment', to: '/recruitment/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    ...recruitmentDashboardRoutes,
    ...openJobRoutes,
    ...recruitmentsRoutes,
    ...candidateRoutes,
    ...pipelineRoutes,
    ...interviewRoutes,
    ...skillZoneRoutes,
    ...configurationRoutes,
  ],
};
