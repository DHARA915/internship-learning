import { FIELD_ACCESS, FIELD_GROUPS, scopeRank, widerScope, type FieldAccess, type FieldGroup, type Scope } from '../../permissions/index.js';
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

/**
 * The HR ladder: Super Admin > HR Manager > HR Executive > everyone else.
 * Someone in HR may act on another person's record (assign leave, decide a request, edit a day ...) only when they stand strictly above that person on the
 * ladder. So an HR executive cannot act on another HR executive or the HR manager, the HR manager cannot act on another HR manager, and the Super Admin acts
 * on everyone. A reporting manager (no HR rank) is limited by the scope of the permission instead: their direct reports.
 */
export const RANK = { member: 1, hrExecutive: 2, hrManager: 3, superAdmin: 4 } as const;
const RANK_OF_ROLE: Record<string, number> = { hr_executive: RANK.hrExecutive, hr_manager: RANK.hrManager, super_admin: RANK.superAdmin };
type Viewer = Pick<ResolvedAccess, 'all' | 'roles' | 'employeeId'>;

/** The rank of the roles a user holds (the highest one; a role that grants everything counts as Super Admin). */
export const rankOfAccess = (access: Pick<ResolvedAccess, 'all' | 'roles'>): number =>
  access.all ? RANK.superAdmin : access.roles.reduce<number>((best, role) => Math.max(best, role.grants_all ? RANK.superAdmin : (RANK_OF_ROLE[role.key] ?? RANK.member)), RANK.member);

/** May `access` act on a person of `targetRank`? Never on yourself (Super Admin excepted); HR staff only on people below them. */
export function mayActOnRank(access: Viewer, employeeId: number, targetRank: number): boolean {
  if (access.all) return true;
  if (access.employeeId === employeeId) return false;
  const own = rankOfAccess(access);
  return own < RANK.hrExecutive || own > targetRank;
}

/** Ranks are read often (every list marks each row with what the viewer may do) and change rarely: a short memory keeps lists to one query. */
const RANK_MEMORY_MS = 15_000;
const rankMemory = new Map<number, { rank: number; at: number }>();

async function loadRanks(employeeIds: number[], force: boolean): Promise<Map<number, number>> {
  const now = Date.now();
  const wanted = [...new Set(employeeIds)];
  const missing = wanted.filter((employeeId) => force || !rankMemory.has(employeeId) || now - rankMemory.get(employeeId)!.at > RANK_MEMORY_MS);
  if (missing.length) {
    const fresh = await accessRepository.ranksOf(missing);
    for (const employeeId of missing) rankMemory.set(employeeId, { rank: fresh.get(employeeId) ?? RANK.member, at: now });
  }
  return new Map(wanted.map((employeeId) => [employeeId, rankMemory.get(employeeId)?.rank ?? RANK.member]));
}

/** Authorization decisions. Deny by default; every check runs on the server. */
export const accessService = {
  rolesAccess,

  /** Builds the signed-in user's resolved access (grants, field access, scope) from their current roles. */
  async resolve(user: { id: number; employeeId: number | null }): Promise<ResolvedAccess> {
    const currentRolesAccess = await rolesAccess(await accessRepository.baseRoleIds(user.id, user.employeeId));
    return { employeeId: user.employeeId, all: currentRolesAccess.grantsAll, roles: currentRolesAccess.roles, grants: currentRolesAccess.grants, fields: currentRolesAccess.fields };
  },

  /** Scope of a permission, or null when it is not granted. */
  scopeOf(access: ResolvedAccess, key: string): Scope | null {
    return access.all ? 'all' : (access.grants[key] ?? null);
  },

  /** Whether the permission is granted at all (any scope). */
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

  /** Reads the HR ranks of these employees so `mayActOn` can answer without waiting. Call it once per list. */
  async preloadRanks(employeeIds: number[]) {
    await loadRanks(employeeIds, false);
  },

  /** What a list row may offer the viewer (the HR ladder above): needs `preloadRanks` for the row's employee first; an unknown one counts as no HR rank. */
  mayActOn(access: ResolvedAccess, employeeId: number): boolean {
    return mayActOnRank(access, employeeId, rankMemory.get(employeeId)?.rank ?? RANK.member);
  },

  /** The server-side check before a write (`what` reads "assign leave to"): reads the current ranks, 403 naming the people who are out of reach. */
  async assertMayActOn(access: ResolvedAccess, employeeIds: number[], what: string) {
    if (access.all) return;
    const ranks = await loadRanks(employeeIds, true);
    const blocked = [...ranks].filter(([employeeId, rank]) => !mayActOnRank(access, employeeId, rank)).map(([employeeId]) => employeeId);
    if (!blocked.length) return;
    if (blocked.length === 1 && blocked[0] === access.employeeId) throw AppError.forbidden(`You cannot ${what} yourself`);
    const who = await accessRepository.namesOf(blocked);
    const reason = rankOfAccess(access) >= RANK.hrManager ? 'the Super Admin looks after the HR Manager' : 'the HR Manager or the Super Admin looks after HR staff';
    throw AppError.forbidden(`You cannot ${what} ${who.slice(0, 3).join(', ')}${who.length > 3 ? ` and ${who.length - 3} more` : ''} (${reason})`);
  },

  /** The ids among `employeeIds` the viewer may act on (for pickers). */
  async actableIds(access: ResolvedAccess, employeeIds: number[]): Promise<Set<number>> {
    if (access.all) return new Set(employeeIds);
    const ranks = await loadRanks(employeeIds, false);
    return new Set(employeeIds.filter((employeeId) => mayActOnRank(access, employeeId, ranks.get(employeeId) ?? RANK.member)));
  },

  /** Roles and accounts changed: forget the ranks that were read. */
  forgetRanks() { rankMemory.clear(); },

  /** The active employees whose own account holds `key` (any scope) — who a permission-gated duty may actually be handed to. */
  employeesHolding(key: string): Promise<Set<number>> {
    return accessRepository.employeesWithPermission(key);
  },
};
