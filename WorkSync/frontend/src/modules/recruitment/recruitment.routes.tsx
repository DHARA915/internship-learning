import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment module base route: /recruitment/*. */
export const recruitmentRoutes: RouteObject = {
  path: 'recruitment',
  handle: { crumb: 'Recruitment', to: '/recruitment/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    // Recruitment → Dashboard: /recruitment/dashboard
    {
      path: 'dashboard',
      lazy: async () => ({ Component: (await import('./submodules/dashboard/pages/RecruitmentDashboardPage')).default }),
      handle: { crumb: 'Dashboard', to: '/recruitment/dashboard', permission: P.recruitmentDashboard.view },
    },
    // Recruitment → Open Jobs: /recruitment/open-jobs
    {
      path: 'open-jobs',
      lazy: async () => ({ Component: (await import('./submodules/open-jobs/pages/OpenJobsPage')).default }),
      handle: { crumb: 'Open Jobs', to: '/recruitment/open-jobs', permission: P.openJob.view },
    },
    // Recruitment → Recruitments: /recruitment/recruitments. Opening a brand-new recruitment still starts from its Open Job.
    {
      path: 'recruitments',
      lazy: async () => ({ Component: (await import('./submodules/recruitments/pages/RecruitmentsPage')).default }),
      handle: { crumb: 'Recruitments', to: '/recruitment/recruitments', permission: P.recruitment.view },
    },
    // Recruitment → Candidates: /recruitment/candidates
    {
      path: 'candidates',
      lazy: async () => ({ Component: (await import('./submodules/candidates/pages/CandidatesPage')).default }),
      handle: { crumb: 'Candidates', to: '/recruitment/candidates', permission: P.candidate.view },
    },
    // Recruitment → Pipeline board: /recruitment/pipeline
    {
      path: 'pipeline',
      lazy: async () => ({ Component: (await import('./submodules/pipeline/pages/PipelinePage')).default }),
      handle: { crumb: 'Recruitment Pipeline', to: '/recruitment/pipeline', permission: P.recruitmentPipeline.view },
    },
    // Recruitment → Interviews: /recruitment/interviews. HR sees every interview; a panelist sees only their own.
    {
      path: 'interviews',
      lazy: async () => ({ Component: (await import('./submodules/interviews/pages/InterviewsPage')).default }),
      handle: { crumb: 'Interviews', to: '/recruitment/interviews', permission: P.interview.view },
    },
    // Recruitment → Skill Zone: /recruitment/skill-zone
    {
      path: 'skill-zone',
      lazy: async () => ({ Component: (await import('./submodules/skill-zone/pages/SkillZonePage')).default }),
      handle: { crumb: 'Skill Zone', to: '/recruitment/skill-zone', permission: P.skillZone.view },
    },
    // Recruitment → Configuration: /recruitment/configuration
    {
      path: 'configuration',
      lazy: async () => ({ Component: (await import('./submodules/configuration/pages/ConfigurationPage')).default }),
      handle: { crumb: 'Configuration', to: '/recruitment/configuration', permission: P.recruitmentConfig.view },
    },
  ],
};
