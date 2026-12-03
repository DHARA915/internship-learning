import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Settings: /settings/users (logins) and /settings/roles (roles & permissions). */
export const settingsRoutes: RouteObject = {
  path: 'settings',
  handle: { crumb: 'Settings' },
  children: [
    { index: true, element: <Navigate to="users" replace /> },
    { path: 'users', lazy: async () => ({ Component: (await import('./submodules/users/pages/UserListPage')).default }), handle: { crumb: 'Users & logins', permission: P.account.view } },
    { path: 'roles', lazy: async () => ({ Component: (await import('./submodules/roles/pages/RolesPage')).default }), handle: { crumb: 'Roles & permissions', permission: P.role.view } },
  ],
};
