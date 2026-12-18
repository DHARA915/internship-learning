import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const comingSoon = (path: string, crumb: string): RouteObject => ({
  path, handle: { crumb }, lazy: async () => ({ Component: (await import('@/components/common/ComingSoonPage')).default }),
});

/** Payroll module base route: /payroll/* (Horilla payroll submenu). */
export const payrollRoutes: RouteObject = {
  path: 'payroll',
  handle: { crumb: 'Payroll', to: '/payroll/view-contract' },
  children: [
    { index: true, element: <Navigate to="view-contract" replace /> },
    // Contracts submodule: /payroll/view-contract (list), /payroll/create-contract?employee=:id and /payroll/update-contract/:id
    { path: 'view-contract', lazy: async () => ({ Component: (await import('./submodules/contracts/pages/ContractListPage')).default }), handle: { crumb: 'Contracts', to: '/payroll/view-contract', permission: P.contract.view } },
    { path: 'create-contract', lazy: async () => ({ Component: (await import('./submodules/contracts/pages/ContractFormPage')).default }), handle: { crumb: 'Create Contract', permission: P.contract.create } },
    { path: 'update-contract/:id', lazy: async () => ({ Component: (await import('./submodules/contracts/pages/ContractFormPage')).default }), handle: { crumb: 'Update Contract', permission: P.contract.edit } },
    comingSoon('view-payslip', 'Payslips'),
    // Configuration submodule: /payroll/payroll-settings-view (Allowances, Deductions, Salary Structures and Settings tabs)
    { path: 'payroll-settings-view', lazy: async () => ({ Component: (await import('./submodules/configuration/pages/ConfigurationPage')).default }), handle: { crumb: 'Configuration', to: '/payroll/payroll-settings-view', permission: [P.salaryComponent.view, P.salaryStructure.view, P.payrollSetting.view] } },
  ],
};
