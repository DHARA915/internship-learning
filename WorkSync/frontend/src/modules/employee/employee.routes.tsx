import { Navigate, type RouteObject } from 'react-router';
import { employeesRoutes } from './submodules/employees/employees.routes';
import { orgChartRoutes } from './submodules/org-chart/orgChart.routes';

const comingSoon = (path: string, crumb: string): RouteObject => ({
  path, handle: { crumb }, lazy: async () => ({ Component: (await import('@/components/common/ComingSoonPage')).default }),
});

/** Employee module base route: /employee/* — each submodule adds its own children. */
export const employeeRoutes: RouteObject = {
  path: 'employee',
  handle: { crumb: 'Employee', to: '/employee/employee-view' },
  children: [
    { index: true, element: <Navigate to="employee-view" replace /> },
    ...employeesRoutes,
    comingSoon('dashboard', 'Dashboard'),
    ...orgChartRoutes,
    comingSoon('requests', 'Requests'),
    comingSoon('work-schedules', 'Work Schedules'),
    comingSoon('policies-discipline', 'Policies & Discipline'),
    comingSoon('employee-settings-view', 'Configuration'),
  ],
};
