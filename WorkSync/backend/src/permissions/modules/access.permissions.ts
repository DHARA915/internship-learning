import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature } = moduleHelpers('access');

feature('Users & Access', 'account', 'Users & logins', ['view', 'create', 'edit']);
feature('Users & Access', 'role', 'Roles & permissions', ['view', 'edit']);
feature('Users & Access', 'audit', 'Audit log', ['view']);

const ACCESS_KEYS = {
  account: { view: 'access.account.view', create: 'access.account.create', edit: 'access.account.edit' },
  role: { view: 'access.role.view', edit: 'access.role.edit' },
  audit: { view: 'access.audit.view' },
} as const;

export const accessPermissions: ModuleDef<typeof ACCESS_KEYS> = {
  key: 'access',
  label: 'Access control',
  features,
  keys: ACCESS_KEYS,
  defaultGrants: {
    // HR Executive creates login accounts; only HR Manager changes roles and reads the audit log.
    hr_executive: grant('all', [ACCESS_KEYS.account.view, ACCESS_KEYS.account.create, ACCESS_KEYS.account.edit]),
    hr_manager: grant('all', [ACCESS_KEYS.role.view, ACCESS_KEYS.role.edit, ACCESS_KEYS.audit.view]),
  },
};
