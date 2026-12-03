import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Contracts submodule: /payroll/view-contract (list), /payroll/create-contract?employee=:id and /payroll/update-contract/:id */
export const contractsRoutes: RouteObject[] = [
  { path: 'view-contract', lazy: async () => ({ Component: (await import('./pages/ContractListPage')).default }), handle: { crumb: 'Contracts', to: '/payroll/view-contract', permission: P.contract.view } },
  { path: 'create-contract', lazy: async () => ({ Component: (await import('./pages/ContractFormPage')).default }), handle: { crumb: 'Create Contract', permission: P.contract.create } },
  { path: 'update-contract/:id', lazy: async () => ({ Component: (await import('./pages/ContractFormPage')).default }), handle: { crumb: 'Update Contract', permission: P.contract.edit } },
];
