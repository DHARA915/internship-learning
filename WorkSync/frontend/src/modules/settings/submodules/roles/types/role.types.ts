import type { FieldAccess, FieldGroup, Scope } from '@/modules/auth';

export interface Role {
  id: number;
  key: string;
  name: string;
  description: string | null;
  parent_role_id: number | null;
  auto_rule: 'all_users' | 'has_direct_reports' | null;
  grants_all: boolean;
  is_system: boolean;
  user_count: number;
  /** Permission key → scope (only what this role adds to its parent). */
  grants: Record<string, Scope>;
  fields: Record<FieldGroup, FieldAccess>;
  /** Why the viewer can't edit this role, or null when they can. */
  edit_block: string | null;
}

/** One row of the role editor: a feature (usually a page or tab) of a sidebar submodule. */
export interface FeatureDef { module: string; submodule: string; feature: string; label: string; actions: string[] }
/** A module or an action with its label (from the server's permission registry). */
export interface CatalogLabel { key: string; label: string }
export interface RoleCatalog {
  /** Modules in sidebar order. */
  modules: CatalogLabel[];
  /** Actions in column order. */
  actions: CatalogLabel[];
  features: FeatureDef[];
  scopes: Scope[];
  field_groups: FieldGroup[];
}
export interface RolesResponse { data: Role[]; catalog: RoleCatalog }

export interface CreateRoleInput { name: string; description?: string; parent_role_id?: number | null }
export interface UpdateRoleInput {
  name: string;
  description: string | null;
  grants: { key: string; scope: Scope }[];
  fields: Record<FieldGroup, FieldAccess>;
}

/** What the permission grid is narrowed to; the page keeps it so choosing another role does not clear the search. */
export interface PermissionFilter { query: string; module: string; grantedOnly: boolean }
