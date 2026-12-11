import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const org = (path: keyof typeof P.orgPage, crumb: string): RouteObject => ({
  path, handle: { crumb, permission: P.orgPage[path].view },
  lazy: async () => ({ Component: (await import('./submodules/organization/pages/OrganizationPage')).default }),
});

/** /settings: left menu (SettingsLayout) + Organization lists, logins, roles. /settings itself opens the first page the user may see. */
export const settingsRoutes: RouteObject = {
  path: 'settings',
  handle: { crumb: 'Settings', to: '/settings' },
  lazy: async () => ({ Component: (await import('./components/SettingsLayout')).default }),
  children: [
    org('companies', 'Companies'),
    org('departments', 'Departments'),
    org('job-positions', 'Job Positions'),
    org('job-roles', 'Job Roles'),
    { path: 'users', lazy: async () => ({ Component: (await import('./submodules/users/pages/UserListPage')).default }), handle: { crumb: 'Users & logins', permission: P.account.view } },
    { path: 'faq-tags', lazy: async () => ({ Component: (await import('./submodules/faq/pages/FaqTagsPage')).default }), handle: { crumb: 'FAQ Tags', permission: P.faq.edit } },
    { path: 'asset-categories', lazy: async () => ({ Component: (await import('./submodules/asset-categories/pages/AssetCategoriesPage')).default }), handle: { crumb: 'Asset Categories', permission: P.assetCategory.view } },
    { path: 'roles', lazy: async () => ({ Component: (await import('./submodules/roles/pages/RolesPage')).default }), handle: { crumb: 'Roles & permissions', permission: P.role.view } },
  ],
};
