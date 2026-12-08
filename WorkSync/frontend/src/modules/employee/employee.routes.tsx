import { Navigate, type RouteObject } from 'react-router';
import { employeesRoutes } from './submodules/employees/employees.routes';
import { orgChartRoutes } from './submodules/org-chart/orgChart.routes';
import { configurationRoutes } from './submodules/configuration/configuration.routes';
import { requestsRoutes } from './submodules/requests/requests.routes';
import { dashboardRoutes } from './submodules/dashboard/dashboard.routes';
import { workSchedulesRoutes } from './submodules/work-schedules/work-schedules.routes';
import { policiesDisciplineRoutes } from './submodules/policies-discipline/policiesDiscipline.routes';

/** Employee module base route: /employee/* — each submodule adds its own children. */
export const employeeRoutes: RouteObject = {
  path: 'employee',
  handle: { crumb: 'Employee', to: '/employee/employee-view' },
  children: [
    { index: true, element: <Navigate to="employee-view" replace /> },
    ...employeesRoutes,
    ...dashboardRoutes,
    ...orgChartRoutes,
    ...requestsRoutes,
    ...workSchedulesRoutes,
    ...policiesDisciplineRoutes,
    ...configurationRoutes,
  ],
};
