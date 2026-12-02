import { createBrowserRouter, Navigate } from 'react-router';
import { authRoutes } from '@/modules/auth';
import { employeeRoutes } from '@/modules/employee';
import { payrollRoutes } from '@/modules/payroll';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { GuestRoute } from './guards/GuestRoute';
import { paths } from './paths';

/**
 * Root router.
 *  GuestRoute     → public pages (login)
 *  ProtectedRoute → AppLayout (sidebar + header) → feature modules (lazy-loaded)
 */
export const router = createBrowserRouter([
  { Component: GuestRoute, children: authRoutes },
  {
    Component: ProtectedRoute,
    children: [
      {
        lazy: async () => ({ Component: (await import('@/components/layout/AppLayout')).default }),
        children: [
          { index: true, element: <Navigate to={paths.employee.list()} replace /> },
          { path: 'dashboard', handle: { crumb: 'Dashboard' }, lazy: async () => ({ Component: (await import('@/components/common/ComingSoonPage')).default }) },
          employeeRoutes,
          payrollRoutes,
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to={paths.root()} replace /> },
]);
