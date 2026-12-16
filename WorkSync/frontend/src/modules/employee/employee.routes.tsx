import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { POLICIES_DISCIPLINE_PERMISSION } from './submodules/policies-discipline/constants/policiesDiscipline.tabs';
import { REQUESTS_PERMISSION } from './submodules/requests/constants/requests.tabs';
import { WORK_SCHEDULES_PERMISSION } from './submodules/work-schedules/constants/workSchedules.tabs';

/** Employee module base route: /employee/*. */
export const employeeRoutes: RouteObject = {
  path: 'employee',
  handle: { crumb: 'Employee', to: '/employee/employee-view' },
  children: [
    { index: true, element: <Navigate to="employee-view" replace /> },
    // Employees submodule: /employee/employee-view (list), -new (create), -update/:id (edit), employee-view/:id (profile).
    {
      path: 'employee-view',
      handle: { crumb: 'Employees', to: '/employee/employee-view', permission: P.employee.view },
      children: [
        { index: true, lazy: async () => ({ Component: (await import('./submodules/employees/pages/EmployeeListPage')).default }) },
        { path: ':id', lazy: async () => ({ Component: (await import('./submodules/employees/pages/EmployeeProfilePage')).default }), handle: { crumb: 'Profile' } },
      ],
    },
    {
      path: 'employee-view-new',
      lazy: async () => ({ Component: (await import('./submodules/employees/pages/EmployeeFormPage')).default }),
      handle: { crumb: 'Add Employee', permission: P.employee.create },
    },
    {
      path: 'employee-view-update/:id',
      lazy: async () => ({ Component: (await import('./submodules/employees/pages/EmployeeFormPage')).default }),
      handle: { crumb: 'Edit Employee', permission: P.employee.edit },
    },
    // Employee → Dashboard (Horilla "employee/dashboard").
    {
      path: 'dashboard',
      handle: { crumb: 'Dashboard', permission: P.dashboard.view },
      lazy: async () => ({ Component: (await import('./submodules/dashboard/pages/EmployeeDashboardPage')).default }),
    },
    // Organization Chart submodule: /employee/organisation-chart
    { path: 'organisation-chart', handle: { crumb: 'Organization Chart', permission: P.orgChart.view }, lazy: async () => ({ Component: (await import('./submodules/org-chart/pages/OrgChartPage')).default }) },
    // Employee → Requests (Horilla "requests"); the tab is ?tab=shift-request etc.
    {
      path: 'requests',
      handle: { crumb: 'Requests', permission: REQUESTS_PERMISSION },
      lazy: async () => ({ Component: (await import('./submodules/requests/pages/RequestsPage')).default }),
    },
    // Employee → Work Schedules (Horilla "work-schedules"); the tab is ?tab=rotating-shift etc.
    {
      path: 'work-schedules',
      handle: { crumb: 'Work Schedules', permission: WORK_SCHEDULES_PERMISSION },
      lazy: async () => ({ Component: (await import('./submodules/work-schedules/pages/WorkSchedulesPage')).default }),
    },
    // Employee → Policies & Discipline (Horilla "policies-discipline"); the tab is ?tab=policies etc.
    {
      path: 'policies-discipline',
      handle: { crumb: 'Policies & Discipline', permission: POLICIES_DISCIPLINE_PERMISSION },
      lazy: async () => ({ Component: (await import('./submodules/policies-discipline/pages/PoliciesDisciplinePage')).default }),
    },
    // Employee → Configuration (Horilla "employee-settings-view"); the tab is ?tab=shifts etc.
    {
      path: 'employee-settings-view',
      handle: { crumb: 'Configuration', permission: P.configurationAny },
      lazy: async () => ({ Component: (await import('./submodules/configuration/pages/ConfigurationPage')).default }),
    },
  ],
};
