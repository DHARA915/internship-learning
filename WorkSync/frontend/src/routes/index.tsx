import { createBrowserRouter, Navigate } from 'react-router';
import { authRoutes } from '@/modules/auth';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { GuestRoute } from './guards/GuestRoute';
import { paths } from './paths';

/**
 * Root router.
 *  - GuestRoute  → public pages (login)
 *  - ProtectedRoute → the app; feature modules (employee, …) are added here as lazy route trees.
 */
export const router = createBrowserRouter([
  { Component: GuestRoute, children: authRoutes },
  {
    Component: ProtectedRoute,
    children: [
      // Temporary home until the app layout (sidebar + header) is built.
      { index: true, lazy: async () => ({ Component: (await import('@/app/SetupPage')).default }) },
    ],
  },
  { path: '*', element: <Navigate to={paths.root()} replace /> },
]);
