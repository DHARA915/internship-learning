import type { FieldAccess, FieldGroup, Scope } from '../../permissions/index.js';

/** A role the user holds (assigned, automatic or inherited). */
export interface AccessRole { id: number; key: string; name: string; grants_all: boolean; /** The role it is built on. */ parent_role_id?: number | null }

/** Everything a user may do, resolved from all their roles (see `rolesAccess`). */
export interface ResolvedAccess {
  employeeId: number | null;
  /** Super Admin: every permission with scope "all". */
  all: boolean;
  roles: AccessRole[];
  grants: Record<string, Scope>;
  fields: Record<FieldGroup, FieldAccess>;
}

/** What a scoped query needs: how far the permission reaches, and from whom. */
export interface ScopeCtx { scope: Scope; employeeId: number | null }

/** Effective permissions of a set of roles (with their ancestors). */
export interface RolesAccess {
  grantsAll: boolean;
  grants: Record<string, Scope>;
  fields: Record<FieldGroup, FieldAccess>;
  roles: AccessRole[];
}
