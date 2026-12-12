import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P, type PermissionReq } from '@/hooks/auth/usePermission';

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
    comingSoon('pipeline', 'Recruitment Pipeline', P.recruitmentPipeline.view),
    comingSoon('candidates', 'Candidates', P.candidate.view),
    comingSoon('interviews', 'Interviews', P.interview.view),
    comingSoon('open-recruitments', 'Open Recruitments', P.openRecruitment.view),
    comingSoon('open-jobs', 'Open Jobs', P.openJob.view),
    comingSoon('skill-zone', 'Skill Zone', P.skillZone.view),
    comingSoon('configuration', 'Configuration', P.recruitmentConfig.view),
  ],
};
