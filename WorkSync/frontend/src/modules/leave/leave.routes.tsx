import { Navigate, type RouteObject } from 'react-router';
import { leaveTypeRoutes } from './submodules/leave-types/leave-types.routes';
import { holidayRoutes } from './submodules/holidays/holidays.routes';
import { companyLeaveRoutes } from './submodules/company-leaves/company-leaves.routes';
import { restrictedLeaveRoutes } from './submodules/restricted-leave/restricted-leave.routes';

/** Leave module base route: /leave/* (Horilla leave menu). The pages built so far are the configuration the other leave pages rely on. */
export const leaveRoutes: RouteObject = {
  path: 'leave',
  handle: { crumb: 'Leave', to: '/leave/leave-types' },
  children: [
    { index: true, element: <Navigate to="leave-types" replace /> },
    ...leaveTypeRoutes,
    ...holidayRoutes,
    ...companyLeaveRoutes,
    ...restrictedLeaveRoutes,
  ],
};
