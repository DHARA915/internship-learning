import { Navigate, type RouteObject } from 'react-router';
import { leaveDashboardRoutes } from './submodules/dashboard/dashboard.routes';
import { myLeaveRequestRoutes } from './submodules/my-leave-requests/my-leave-requests.routes';
import { leaveCalendarRoutes } from './submodules/calendar/calendar.routes';
import { leaveRequestRoutes } from './submodules/leave-requests/leave-requests.routes';
import { leaveBalanceRoutes } from './submodules/leave-balance/leave-balance.routes';
import { assignedLeaveRoutes } from './submodules/assigned-leave/assigned-leave.routes';
import { leaveTypeRoutes } from './submodules/leave-types/leave-types.routes';
import { holidayRoutes } from './submodules/holidays/holidays.routes';
import { companyLeaveRoutes } from './submodules/company-leaves/company-leaves.routes';
import { restrictedLeaveRoutes } from './submodules/restricted-leave/restricted-leave.routes';

/** Leave module base route: /leave/* (Horilla leave menu). The pages built so far are the configuration the other leave pages rely on. */
export const leaveRoutes: RouteObject = {
  path: 'leave',
  handle: { crumb: 'Leave', to: '/leave/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    ...leaveDashboardRoutes,
    ...myLeaveRequestRoutes,
    ...leaveRequestRoutes,
    ...leaveCalendarRoutes,
    ...leaveBalanceRoutes,
    ...assignedLeaveRoutes,
    ...leaveTypeRoutes,
    ...holidayRoutes,
    ...companyLeaveRoutes,
    ...restrictedLeaveRoutes,
  ],
};
