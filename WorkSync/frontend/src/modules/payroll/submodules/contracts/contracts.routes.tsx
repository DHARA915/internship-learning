import type { RouteObject } from 'react-router';

/** Contracts submodule: /payroll/view-contract (list), /payroll/create-contract?employee=:id and /payroll/update-contract/:id */
export const contractsRoutes: RouteObject[] = [
  { path: 'view-contract', lazy: async () => ({ Component: (await import('./pages/ContractListPage')).default }), handle: { crumb: 'Contracts', to: '/payroll/view-contract' } },
  { path: 'create-contract', lazy: async () => ({ Component: (await import('./pages/ContractFormPage')).default }), handle: { crumb: 'Create Contract' } },
  { path: 'update-contract/:id', lazy: async () => ({ Component: (await import('./pages/ContractFormPage')).default }), handle: { crumb: 'Update Contract' } },
];
