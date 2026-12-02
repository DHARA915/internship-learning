import type { RouteObject } from 'react-router';

/** Public auth routes (rendered inside GuestRoute). Pages are lazy-loaded. */
export const authRoutes: RouteObject[] = [
  {
    path: 'login',
    lazy: async () => ({ Component: (await import('./pages/LoginPage')).default }),
    handle: { title: 'Sign in' },
  },
];
