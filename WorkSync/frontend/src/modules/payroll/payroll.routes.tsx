import { Navigate, type RouteObject } from 'react-router';
import { contractsRoutes } from './submodules/contracts/contracts.routes';

const comingSoon = (path: string, crumb: string): RouteObject => ({
  path, handle: { crumb }, lazy: async () => ({ Component: (await import('@/components/common/ComingSoonPage')).default }),
});

/** Payroll module base route: /payroll/* (Horilla payroll submenu). */
export const payrollRoutes: RouteObject = {
  path: 'payroll',
  handle: { crumb: 'Payroll', to: '/payroll/view-contract' },
  children: [
    { index: true, element: <Navigate to="view-contract" replace /> },
    ...contractsRoutes,
    comingSoon('dashboard', 'Dashboard'),
    comingSoon('view-payslip', 'Payslips'),
    comingSoon('view-loan', 'Loans & Salary Advances'),
    comingSoon('view-reimbursement', 'Encashments & Reimbursements'),
    comingSoon('filing-status-view', 'Income Tax'),
    comingSoon('component-report', 'Component Report'),
    comingSoon('payroll-settings-view', 'Configuration'),
  ],
};
