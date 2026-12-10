import { Navigate, type RouteObject } from 'react-router';
import { leaveBalanceRoutes } from './submodules/leave-balance/leave-balance.routes';
import { assignedLeaveRoutes } from './submodules/assigned-leave/assigned-leave.routes';
import { leaveTypeRoutes } from './submodules/leave-types/leave-types.routes';
import { holidayRoutes } from './submodules/holidays/holidays.routes';
import { companyLeaveRoutes } from './submodules/company-leaves/company-leaves.routes';
import { restrictedLeaveRoutes } from './submodules/restricted-leave/restricted-leave.routes';

/** Leave module base route: /leave/* (Horilla leave menu). The pages built so far are the configuration the other leave pages rely on. */
export const leaveRoutes: RouteObject = {
  path: 'leave',
  handle: { crumb: 'Leave', to: '/leave/leave-balance' },
  children: [
    { index: true, element: <Navigate to="leave-balance" replace /> },
    ...leaveBalanceRoutes,
    ...assignedLeaveRoutes,
    ...leaveTypeRoutes,
    ...holidayRoutes,
    ...companyLeaveRoutes,
    ...restrictedLeaveRoutes,
  ],
};
