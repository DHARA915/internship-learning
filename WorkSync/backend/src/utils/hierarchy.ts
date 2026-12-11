import type { ResolvedAccess } from '../types/access/access.types.js';

/**
 * The HR ladder: Super Admin > HR Manager > HR Executive > everyone else.
 * Someone in HR may act on another person's record (assign leave, decide a request, edit a day ...) only when they stand strictly above that person on the
 * ladder. So an HR executive cannot act on another HR executive or the HR manager, the HR manager cannot act on another HR manager, and the Super Admin acts
 * on everyone. A reporting manager (no HR rank) is limited by the scope of the permission instead: their direct reports.
 */
export const RANK = { member: 1, hrExecutive: 2, hrManager: 3, superAdmin: 4 } as const;

const RANK_OF_ROLE: Record<string, number> = { hr_executive: RANK.hrExecutive, hr_manager: RANK.hrManager, super_admin: RANK.superAdmin };

/** The rank a set of roles gives (the highest one; a role that grants everything counts as Super Admin). */
export const rankOfRoles = (roles: { key: string; grants_all: boolean }[]): number =>
  roles.reduce<number>((best, role) => Math.max(best, role.grants_all ? RANK.superAdmin : (RANK_OF_ROLE[role.key] ?? RANK.member)), RANK.member);

export const rankOfAccess = (access: Pick<ResolvedAccess, 'all' | 'roles'>): number => (access.all ? RANK.superAdmin : rankOfRoles(access.roles));

/** May `access` act on a person of `targetRank`? Never on yourself (Super Admin excepted); HR staff only on people below them. */
export function mayActOnRank(access: Pick<ResolvedAccess, 'all' | 'roles' | 'employeeId'>, employeeId: number, targetRank: number): boolean {
  if (access.all) return true;
  if (access.employeeId === employeeId) return false;
  const own = rankOfAccess(access);
  return own < RANK.hrExecutive || own > targetRank;
}

/** Why somebody was refused, in words for the screen. */
export function refusalReason(access: Pick<ResolvedAccess, 'all' | 'roles'>): string {
  return rankOfAccess(access) >= RANK.hrManager ? 'the Super Admin looks after the HR Manager' : 'the HR Manager or the Super Admin looks after HR staff';
}
