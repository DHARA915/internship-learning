import { createBrowserRouter, Navigate } from 'react-router';
import { accountRoutes, authRoutes } from '@/modules/auth';
import { settingsRoutes } from '@/modules/settings';
import { employeeRoutes } from '@/modules/employee';
import { attendanceRoutes } from '@/modules/attendance';
import { leaveRoutes } from '@/modules/leave';
import { expenseRoutes } from '@/modules/expense/expense.routes';
import { assetRoutes } from '@/modules/assets';
import { payrollRoutes } from '@/modules/payroll';
import { recruitmentRoutes } from '@/modules/recruitment';
import { projectRoutes } from '@/modules/project';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { GuestRoute } from './guards/GuestRoute';
import { paths } from './paths';
/**
 * Root router.
 *  /careers       → the public careers page: no login either way, no AppLayout, reachable whether signed in or not
 *  GuestRoute     → public pages (login)
 *  ProtectedRoute → AppLayout (sidebar + header) → feature modules (lazy-loaded)
 */
export const router = createBrowserRouter([
  { path: 'careers', lazy: async () => ({ Component: (await import('@/modules/careers/pages/CareersPage')).default }) },
  { Component: GuestRoute, children: authRoutes },
  {
    Component: ProtectedRoute,
    children: [
      ...accountRoutes,
      {
        lazy: async () => ({ Component: (await import('@/components/layout/AppLayout')).default }),
        children: [
          { index: true, element: <Navigate to={paths.employee.list()} replace /> },
          // The main Dashboard (Horilla): a cross-module summary, company/team/personal view decided by the dashboard permission's scope — every role reaches it.
          { path: 'dashboard', handle: { crumb: 'Dashboard' }, lazy: async () => ({ Component: (await import('@/modules/dashboard/pages/MainDashboardPage')).default }) },
          employeeRoutes,
          attendanceRoutes,
          leaveRoutes,
          assetRoutes,
          payrollRoutes,
          recruitmentRoutes,
          projectRoutes,
          settingsRoutes,
          expenseRoutes
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to={paths.root()} replace /> },
]);
