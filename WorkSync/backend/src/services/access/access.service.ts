import { FIELD_ACCESS, FIELD_GROUPS, scopeRank, widerScope, type FieldAccess, type FieldGroup, type Scope } from '../../constants/permissions.js';
import { accessRepository } from '../../repositories/access/access.repository.js';
import { employeesInScope } from '../../repositories/access/access.scope.js';
import { AppError } from '../../utils/AppError.js';
import type { ResolvedAccess, RolesAccess, ScopeCtx } from '../../types/access/access.types.js';

const NO_FIELDS = (): Record<FieldGroup, FieldAccess> => ({ personal: 'hidden', sensitive: 'hidden' });
const higher = (first: FieldAccess, second: FieldAccess) => (FIELD_ACCESS.indexOf(first) >= FIELD_ACCESS.indexOf(second) ? first : second);

/** Union of the given roles and their ancestors: wider scope / higher field access wins. */
async function rolesAccess(roleIds: number[]): Promise<RolesAccess> {
  const { roles, grants, fields } = await accessRepository.expand(roleIds);
  const out: RolesAccess = { grantsAll: roles.some((role) => role.grants_all), grants: {}, fields: NO_FIELDS(), roles };
  for (const grantRow of grants) out.grants[grantRow.key] = out.grants[grantRow.key] ? widerScope(out.grants[grantRow.key]!, grantRow.scope as Scope) : (grantRow.scope as Scope);
  for (const fieldRow of fields) out.fields[fieldRow.field_group as FieldGroup] = higher(out.fields[fieldRow.field_group as FieldGroup], fieldRow.access as FieldAccess);
  if (out.grantsAll) out.fields = { personal: 'edit', sensitive: 'edit' };
  return out;
}

/** Authorization decisions. Deny by default; every check runs on the server. */
export const accessService = {
  rolesAccess,

  async resolve(user: { id: number; employeeId: number | null }): Promise<ResolvedAccess> {
    const currentRolesAccess = await rolesAccess(await accessRepository.baseRoleIds(user.id, user.employeeId));
    return { employeeId: user.employeeId, all: currentRolesAccess.grantsAll, roles: currentRolesAccess.roles, grants: currentRolesAccess.grants, fields: currentRolesAccess.fields };
  },

  /** Scope of a permission, or null when it is not granted. */
  scopeOf(access: ResolvedAccess, key: string): Scope | null {
    return access.all ? 'all' : (access.grants[key] ?? null);
  },

  can(access: ResolvedAccess, key: string) {
    return this.scopeOf(access, key) !== null;
  },

  /** Throws 403 unless the permission is granted; returns the scope context for queries. */
  require(access: ResolvedAccess, key: string): ScopeCtx {
    const scope = this.scopeOf(access, key);
    if (!scope) throw AppError.forbidden();
    return { scope, employeeId: access.employeeId };
  },

  /** Throws 403 unless every employee is within the permission's scope. */
  async requireReach(access: ResolvedAccess, key: string, employeeIds: number[]): Promise<ScopeCtx> {
    const ctx = this.require(access, key);
    if (!(await employeesInScope(employeeIds, ctx))) throw AppError.forbidden("You don't have access to this employee");
    return ctx;
  },

  /** Field access on one employee's record: your own record is always readable. */
  fieldAccess(access: ResolvedAccess, employeeId: number): Record<FieldGroup, FieldAccess> {
    if (access.employeeId !== null && access.employeeId === employeeId) {
      return Object.fromEntries(FIELD_GROUPS.map((group) => [group, higher(access.fields[group], 'view')])) as Record<FieldGroup, FieldAccess>;
    }
    return access.fields;
  },

  /** Separation of duties: nobody edits their own sensitive data (salary, bank, contract). */
  isSelf(access: ResolvedAccess, employeeId: number) {
    return access.employeeId !== null && access.employeeId === employeeId;
  },

  /**
   * No privilege escalation: an actor may grant (or take away) a set of roles only if they already hold
   * every permission of those roles at the same or wider scope, and the same or higher field access.
   */
  covers(actor: ResolvedAccess, target: RolesAccess): boolean {
    if (actor.all) return true;
    if (target.grantsAll) return false;
    const scopesOk = Object.entries(target.grants).every(([key, scope]) => {
      const mine = actor.grants[key];
      return !!mine && scopeRank(mine) >= scopeRank(scope);
    });
    const fieldsOk = FIELD_GROUPS.every((group) => FIELD_ACCESS.indexOf(actor.fields[group]) >= FIELD_ACCESS.indexOf(target.fields[group]));
    return scopesOk && fieldsOk;
  },
};
