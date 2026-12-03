import type { RouteObject } from 'react-router';

/** Public auth routes (rendered inside GuestRoute). Pages are lazy-loaded. */
export const authRoutes: RouteObject[] = [
  {
    path: 'login',
    lazy: async () => ({ Component: (await import('./pages/LoginPage')).default }),
    handle: { title: 'Sign in' },
  },
];

/** Signed-in, outside the app layout (also reachable while a temporary password is active). */
export const accountRoutes: RouteObject[] = [
  {
    path: 'change-password',
    lazy: async () => ({ Component: (await import('./pages/ChangePasswordPage')).default }),
    handle: { title: 'Change password' },
  },
];
