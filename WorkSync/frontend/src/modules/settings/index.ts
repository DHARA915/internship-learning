// Public API of the settings module — import from '@/modules/settings' only.
export { settingsRoutes } from './settings.routes';
export { accountService } from './submodules/users/services/account.service';
export { roleService } from './submodules/roles/services/role.service';
export type * from './submodules/users/types/account.types';
export type * from './submodules/roles/types/role.types';
export { organizationService } from './submodules/organization/services/organization.service';
export type * from './submodules/organization/types/organization.types';
export { visibleSettings } from './constants/settings.nav';
