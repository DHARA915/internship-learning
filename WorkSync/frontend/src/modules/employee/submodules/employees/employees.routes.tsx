import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Employees submodule: /employee/employee-view (list), -new (create), -update/:id (edit), employee-view/:id (profile). */
export const employeesRoutes: RouteObject[] = [
  {
    path: 'employee-view',
    handle: { crumb: 'Employees', to: '/employee/employee-view', permission: P.employee.view },
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./pages/EmployeeListPage')).default }) },
      { path: ':id', lazy: async () => ({ Component: (await import('./pages/EmployeeProfilePage')).default }), handle: { crumb: 'Profile' } },
    ],
  },
  {
    path: 'employee-view-new',
    lazy: async () => ({ Component: (await import('./pages/EmployeeFormPage')).default }),
    handle: { crumb: 'Add Employee', permission: P.employee.create },
  },
  {
    path: 'employee-view-update/:id',
    lazy: async () => ({ Component: (await import('./pages/EmployeeFormPage')).default }),
    handle: { crumb: 'Edit Employee', permission: P.employee.edit },
  },
];
