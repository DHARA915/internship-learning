import { Navigate, type RouteObject } from 'react-router';
import { employeesRoutes } from './submodules/employees/employees.routes';
import { orgChartRoutes } from './submodules/org-chart/orgChart.routes';
import { configurationRoutes } from './submodules/configuration/configuration.routes';
import { requestsRoutes } from './submodules/requests/requests.routes';
import { workSchedulesRoutes } from './submodules/work-schedules/work-schedules.routes';
import { policiesDisciplineRoutes } from './submodules/policies-discipline/policiesDiscipline.routes';
import type { PermissionReq } from '@/hooks/auth/usePermission';

const comingSoon = (path: string, crumb: string, permission?: PermissionReq): RouteObject => ({
  path, handle: { crumb, permission }, lazy: async () => ({ Component: (await import('@/components/common/ComingSoonPage')).default }),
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
    ...requestsRoutes,
    ...workSchedulesRoutes,
    ...policiesDisciplineRoutes,
    ...configurationRoutes,
  ],
};
