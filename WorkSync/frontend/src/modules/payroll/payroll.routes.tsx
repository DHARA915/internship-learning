import { Navigate, type RouteObject } from 'react-router';
import { contractsRoutes } from './submodules/contracts/contracts.routes';

/** Payroll module base route: /payroll/* */
export const payrollRoutes: RouteObject = {
  path: 'payroll',
  handle: { crumb: 'Payroll' },
  children: [
    { index: true, element: <Navigate to="/dashboard" replace /> },
    ...contractsRoutes,
  ],
};
