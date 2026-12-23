/**
 * Access-control registry: the single source of truth for permissions.
 *
 * Each module declares its own features, typed keys and default role grants in ./modules/<module>.permissions.ts.
 * This file joins them, checks them, and exposes the catalog the app uses:
 *  - FEATURES / PERMISSIONS: every `module.feature.action` (the seeder copies them into the `permissions` table),
 *  - PERMISSION_KEYS: typed keys routes and services check (code checks keys, never role names),
 *  - SYSTEM_ROLES: the five system roles with their merged default grants (the seeder writes them only for a new role
 *    or a new permission, so changes made in Roles & Permissions are never overwritten),
 *  - MODULES / ACTIONS: labels for the role editor.
 *
 * Adding a module: create its file in ./modules, then add it to MODULE_DEFS below. Nothing else changes.
 */
import { ACTIONS, type FeatureDef, type Grants, type ModuleDef, type PermissionDef, type Scope, type SystemRoleKey } from './permission.types.js';
import { SYSTEM_ROLE_BASES, type SystemRoleBase } from './roles.js';
import { employeePermissions } from './modules/employee.permissions.js';
import { attendancePermissions } from './modules/attendance.permissions.js';
import { leavePermissions } from './modules/leave.permissions.js';
import { assetPermissions } from './modules/asset.permissions.js';
import { payrollPermissions } from './modules/payroll.permissions.js';
import { recruitmentPermissions } from './modules/recruitment.permissions.js';
import { projectPermissions } from './modules/project.permissions.js';
import { settingsPermissions } from './modules/settings.permissions.js';
import { accessPermissions } from './modules/access.permissions.js';

/** Every module, in sidebar order (the role editor shows them in this order). */
const MODULE_DEFS = [employeePermissions, attendancePermissions, leavePermissions, assetPermissions, payrollPermissions, recruitmentPermissions, projectPermissions, settingsPermissions, accessPermissions] as const satisfies readonly ModuleDef<object>[];

/** Module key and label, for the role editor. */
export const MODULES = MODULE_DEFS.map((moduleDef) => ({ key: moduleDef.key, label: moduleDef.label }));

const OWN_OR_ALL = new Set<string>(MODULE_DEFS.filter((moduleDef) => 'ownOrAll' in moduleDef && moduleDef.ownOrAll).map((moduleDef) => moduleDef.key));

/** The scope a chosen one works as: in a module that only knows "own" and "all", anything narrower than "all" is "own", never everyone. */
export const workingScope = (key: string, scope: Scope): Scope => (scope !== 'all' && OWN_OR_ALL.has(key.split('.')[0]!) ? 'own' : scope);

/** Every feature and its actions, grouped by module and submodule as in the sidebar (each tab is its own row). */
export const FEATURES: FeatureDef[] = MODULE_DEFS.flatMap((moduleDef) => moduleDef.features);

export const PERMISSIONS: PermissionDef[] = FEATURES.flatMap((featureDef) =>
  featureDef.actions.map((action) => ({ key: `${featureDef.module}.${featureDef.feature}.${action}`, module: featureDef.module, feature: featureDef.feature, action, label: featureDef.label })));

/** Typed keys used by routes and services, e.g. PERMISSION_KEYS.shiftRequest.approve → 'employee.shift_request.approve'. */
export const PERMISSION_KEYS = {
  ...employeePermissions.keys,
  ...attendancePermissions.keys,
  ...leavePermissions.keys,
  ...assetPermissions.keys,
  ...payrollPermissions.keys,
  ...recruitmentPermissions.keys,
  ...projectPermissions.keys,
  ...accessPermissions.keys,
} as const;

export interface RoleDef extends SystemRoleBase { grants: Grants }

/** A role's default grants: what each module gives it, joined. */
const grantsFor = (roleKey: SystemRoleKey): Grants =>
  Object.assign({}, ...MODULE_DEFS.map((moduleDef) => moduleDef.defaultGrants[roleKey] ?? {}));

/** The five system roles with their default grants. A role holds only what it adds to its parent. */
export const SYSTEM_ROLES: RoleDef[] = SYSTEM_ROLE_BASES.map((role) => ({ ...role, grants: role.grantsAll ? {} : grantsFor(role.key) }));

/** Problems in the registry (empty when it is consistent). Checked at start-up and by the tests. */
export function registryProblems(): string[] {
  const problems: string[] = [];
  const known = new Set<string>();
  const actionKeys = new Set<string>(ACTIONS.map((action) => action.key));
  const moduleKeys = new Set<string>();
  for (const moduleDef of MODULE_DEFS) {
    if (moduleKeys.has(moduleDef.key)) problems.push(`Module "${moduleDef.key}" is registered twice`);
    moduleKeys.add(moduleDef.key);
    if (!moduleDef.label.trim()) problems.push(`Module "${moduleDef.key}" has no label`);
    for (const featureDef of moduleDef.features) {
      if (featureDef.module !== moduleDef.key) problems.push(`Feature "${featureDef.feature}" says module "${featureDef.module}" but is declared in "${moduleDef.key}"`);
      if (!featureDef.label.trim() || !featureDef.submodule.trim()) problems.push(`Feature "${moduleDef.key}.${featureDef.feature}" needs a label and a submodule`);
      if (!featureDef.actions.length) problems.push(`Feature "${moduleDef.key}.${featureDef.feature}" has no actions`);
      for (const action of featureDef.actions) {
        if (!actionKeys.has(action)) problems.push(`Action "${action}" of "${moduleDef.key}.${featureDef.feature}" is not in ACTIONS`);
        const key = `${moduleDef.key}.${featureDef.feature}.${action}`;
        if (known.has(key)) problems.push(`Permission "${key}" is declared twice`);
        known.add(key);
      }
    }
  }
  for (const moduleDef of MODULE_DEFS) {
    for (const [roleKey, grants] of Object.entries(moduleDef.defaultGrants)) {
      if (!SYSTEM_ROLE_BASES.some((role) => role.key === roleKey)) problems.push(`Module "${moduleDef.key}" grants to unknown role "${roleKey}"`);
      for (const key of Object.keys(grants ?? {})) {
        if (!known.has(key)) problems.push(`Role "${roleKey}" is granted unknown permission "${key}"`);
        else if (!key.startsWith(`${moduleDef.key}.`)) problems.push(`Module "${moduleDef.key}" grants "${key}", which belongs to another module`);
      }
    }
  }
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'string') { if (!known.has(value)) problems.push(`PERMISSION_KEYS.${path} = "${value}" is not a declared permission`); return; }
    for (const [name, child] of Object.entries(value as Record<string, unknown>)) walk(child, path ? `${path}.${name}` : name);
  };
  walk(PERMISSION_KEYS, '');
  return problems;
}

// Fail fast: a mistake in a module file stops the server at start-up with a clear message.
const problems = registryProblems();
if (problems.length) throw new Error(`Permission registry is inconsistent:\n - ${problems.join('\n - ')}`);
