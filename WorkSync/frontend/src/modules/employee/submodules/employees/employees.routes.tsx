import type { RouteObject } from 'react-router';

/** Employees submodule: /employee/employee-view (list), -new (create), -update/:id (edit), employee-view/:id (profile). */
export const employeesRoutes: RouteObject[] = [
  {
    path: 'employee-view',
    handle: { crumb: 'Employees', to: '/employee/employee-view' },
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./pages/EmployeeListPage')).default }) },
      { path: ':id', lazy: async () => ({ Component: (await import('./pages/EmployeeProfilePage')).default }), handle: { crumb: 'Profile' } },
    ],
  },
  {
    path: 'employee-view-new',
    lazy: async () => ({ Component: (await import('./pages/EmployeeFormPage')).default }),
    handle: { crumb: 'Add Employee' },
  },
  {
    path: 'employee-view-update/:id',
    lazy: async () => ({ Component: (await import('./pages/EmployeeFormPage')).default }),
    handle: { crumb: 'Edit Employee' },
  },
];
