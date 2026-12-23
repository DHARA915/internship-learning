/** Public entry point for permissions: import everything access-related from here. */
export {
  SCOPES, scopeRank, widerScope, SUPER_ADMIN_ONLY, FIELD_GROUPS, FIELD_ACCESS, AUTO_RULES, ACTIONS, CRUD, SYSTEM_ROLE_KEYS,
  type Scope, type FieldGroup, type FieldAccess, type AutoRule, type Action, type FeatureDef, type PermissionDef, type Grants, type ModuleDef, type SystemRoleKey,
} from './permission.types.js';
export { MODULES, FEATURES, PERMISSIONS, PERMISSION_KEYS, SYSTEM_ROLES, workingScope, registryProblems, type RoleDef } from './registry.js';
export { CONFIG_FEATURES, configKey, type ConfigListType } from './modules/employee.permissions.js';
export { ORG_FEATURES, orgKey, type OrgListType } from './modules/settings.permissions.js';
