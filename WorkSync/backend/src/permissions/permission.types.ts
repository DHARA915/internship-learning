/**
 * Building blocks shared by every module's permission file: scopes, field access, actions, and the shapes a module
 * declares. Nothing here names a module; modules live in ./modules, the registry joins them.
 */

/** How far a permission reaches. Ordered narrowest → widest ("wider scope wins" when roles overlap). */
export const SCOPES = ['own', 'direct_reports', 'all_reports', 'department', 'company', 'all'] as const;
export type Scope = (typeof SCOPES)[number];
export const scopeRank = (scope: Scope) => SCOPES.indexOf(scope);
export const widerScope = (first: Scope, second: Scope): Scope => (scopeRank(first) >= scopeRank(second) ? first : second);

/** Groups of employee fields that roles can hide, view or edit. Public + Work fields follow record access. */
export const FIELD_GROUPS = ['personal', 'sensitive'] as const;
export type FieldGroup = (typeof FIELD_GROUPS)[number];
export const FIELD_ACCESS = ['hidden', 'view', 'edit'] as const;
export type FieldAccess = (typeof FIELD_ACCESS)[number];

/** Roles the system gives automatically (never assigned by hand). */
export const AUTO_RULES = ['all_users', 'has_direct_reports'] as const;
export type AutoRule = (typeof AUTO_RULES)[number];

/**
 * Every action a feature may have, in the order the role editor shows its columns, with the column label.
 * Prefer the standard ones (view, create, edit, delete, approve, export); add a new one here only when a module truly needs it.
 */
export const ACTIONS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'archive', label: 'Archive' },
  { key: 'delete', label: 'Delete' },
  { key: 'export', label: 'Export' },
  { key: 'approve', label: 'Approve / Reject' },
  { key: 'validate', label: 'Validate' },
  { key: 'approve_ot', label: 'Approve overtime' },
  { key: 'publish', label: 'Publish' },
  { key: 'upload', label: 'Upload' },
  { key: 'login_block', label: 'Block login' },
  { key: 'use', label: 'Use' },
  { key: 'manage', label: 'Manage' },
] as const;
export type Action = (typeof ACTIONS)[number]['key'];

export const CRUD: Action[] = ['view', 'create', 'edit', 'delete'];

/** One row of the role editor: a feature (usually a page or tab) of a sidebar submodule. Key: `module.feature.action`. */
export interface FeatureDef {
  module: string;
  /** Sidebar submodule (or Settings group) the feature belongs to; the role editor groups rows by it. */
  submodule: string;
  feature: string;
  /** Row label: the page or tab name. */
  label: string;
  actions: Action[];
}

export interface PermissionDef { key: string; module: string; feature: string; action: string; label: string }

/** The five system roles (their grants come from the module files). */
export const SYSTEM_ROLE_KEYS = ['super_admin', 'employee', 'reporting_manager', 'hr_executive', 'hr_manager'] as const;
export type SystemRoleKey = (typeof SYSTEM_ROLE_KEYS)[number];

/**
 * A key that is never declared, so no role can be granted it: only Super Admin (who has every permission) passes.
 * Use it for actions that have no page of their own to grant them on.
 */
export const SUPER_ADMIN_ONLY = 'access.super_admin_only.use';

/** Permission key → scope. */
export type Grants = Record<string, Scope>;

/**
 * What one module declares: its label, its features (rows of the role editor, in sidebar order), the typed keys code
 * checks, and what each system role gets by default. A role lists only what it adds to its parent role.
 */
export interface ModuleDef<Keys = Record<string, Record<string, string>>> {
  key: string;
  label: string;
  features: FeatureDef[];
  keys: Keys;
  defaultGrants: Partial<Record<SystemRoleKey, Grants>>;
  /** Its records belong to the people on them (a project's members, a stage's manager), not to a department: a scope between "own" and "all" counts as "own". */
  ownOrAll?: true;
}

/** `scope` for every key in `keys`. */
export const grant = (scope: Scope, keys: readonly string[]): Grants => Object.fromEntries(keys.map((key) => [key, scope]));

/** Helpers for one module's file: declare a feature, and list a feature's keys (all actions, or some). */
export function moduleHelpers(module: string) {
  const features: FeatureDef[] = [];
  const feature = (submodule: string, featureKey: string, label: string, actions: Action[]): FeatureDef => {
    const featureDef = { module, submodule, feature: featureKey, label, actions };
    features.push(featureDef);
    return featureDef;
  };
  /** e.g. keysOf('shift_request', ['view', 'approve']) → ['employee.shift_request.view', 'employee.shift_request.approve'] */
  const keysOf = (featureKey: string, actions?: Action[]): string[] => {
    const featureDef = features.find((candidate) => candidate.feature === featureKey);
    if (!featureDef) throw new Error(`Unknown feature ${module}.${featureKey}`);
    return (actions ?? featureDef.actions).map((action) => {
      if (!featureDef.actions.includes(action)) throw new Error(`${module}.${featureKey} has no action "${action}"`);
      return `${module}.${featureKey}.${action}`;
    });
  };
  return { features, feature, keysOf };
}
