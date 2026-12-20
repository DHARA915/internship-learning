import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Project module base route: /project/*. */
export const projectRoutes: RouteObject = {
  path: 'project',
  handle: { crumb: 'Project', to: '/project/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    // Project → Dashboard: /project/dashboard
    {
      path: 'dashboard',
      lazy: async () => ({ Component: (await import('./submodules/dashboard/pages/ProjectDashboardPage')).default }),
      handle: { crumb: 'Dashboard', to: '/project/dashboard', permission: P.projectDashboard.view },
    },
    // Project → Projects: /project/projects
    {
      path: 'projects',
      lazy: async () => ({ Component: (await import('./submodules/projects/pages/ProjectsPage')).default }),
      handle: { crumb: 'Projects', to: '/project/projects', permission: P.project.view },
    },
    // Project → Tasks: /project/tasks
    {
      path: 'tasks',
      lazy: async () => ({ Component: (await import('./submodules/tasks/pages/TasksPage')).default }),
      handle: { crumb: 'Tasks', to: '/project/tasks', permission: P.task.view },
    },
    // Project → Board: /project/board
    {
      path: 'board',
      lazy: async () => ({ Component: (await import('./submodules/board/pages/BoardPage')).default }),
      handle: { crumb: 'Board', to: '/project/board', permission: P.task.view },
    },
    // Project → Milestones: /project/milestones
    {
      path: 'milestones',
      lazy: async () => ({ Component: (await import('./submodules/milestones/pages/MilestonesPage')).default }),
      handle: { crumb: 'Milestones', to: '/project/milestones', permission: P.milestone.view },
    },
    // Project → Timesheets: /project/timesheets
    {
      path: 'timesheets',
      lazy: async () => ({ Component: (await import('./submodules/timesheets/pages/TimesheetsPage')).default }),
      handle: { crumb: 'Timesheets', to: '/project/timesheets', permission: P.timesheet.view },
    },
  ],
};
