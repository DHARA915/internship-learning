import { accessRepository } from '../../repositories/access/access.repository.js';
import { AppError } from '../../utils/AppError.js';
import { RANK, mayActOnRank, refusalReason } from '../../utils/hierarchy.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** Ranks are read often (every list marks each row with what the viewer may do), and change rarely: a short memory keeps lists to one query. */
const MEMORY_MS = 15_000;
const memory = new Map<number, { rank: number; at: number }>();

async function load(employeeIds: number[], force: boolean): Promise<Map<number, number>> {
  const now = Date.now();
  const wanted = [...new Set(employeeIds)];
  const missing = wanted.filter((employeeId) => force || !memory.has(employeeId) || now - memory.get(employeeId)!.at > MEMORY_MS);
  if (missing.length) {
    const fresh = await accessRepository.ranksOf(missing);
    for (const employeeId of missing) memory.set(employeeId, { rank: fresh.get(employeeId) ?? RANK.member, at: now });
  }
  return new Map(wanted.map((employeeId) => [employeeId, memory.get(employeeId)?.rank ?? RANK.member]));
}

/** The HR ladder (utils/hierarchy.ts) applied to people: who may act on whom. */
export const hierarchyService = {
  /** Reads the ranks of these employees, so the flags below can answer without waiting. Call it once per list. */
  async preload(employeeIds: number[]) {
    await load(employeeIds, false);
  },

  /** What a list row may offer the viewer: needs `preload` for the row's employee first (an unknown one counts as no HR rank). */
  mayActOn(access: ResolvedAccess, employeeId: number): boolean {
    return mayActOnRank(access, employeeId, memory.get(employeeId)?.rank ?? RANK.member);
  },

  /** The server-side check before a write (`what` reads "assign leave to"): always reads the current ranks. 403 naming the people who are out of reach. */
  async assertMayActOn(access: ResolvedAccess, employeeIds: number[], what: string) {
    if (access.all) return;
    const ranks = await load(employeeIds, true);
    const blocked = [...ranks].filter(([employeeId, rank]) => !mayActOnRank(access, employeeId, rank)).map(([employeeId]) => employeeId);
    if (!blocked.length) return;
    if (blocked.length === 1 && blocked[0] === access.employeeId) throw AppError.forbidden(`You cannot ${what} yourself`);
    const who = await accessRepository.namesOf(blocked);
    throw AppError.forbidden(`You cannot ${what} ${who.slice(0, 3).join(', ')}${who.length > 3 ? ` and ${who.length - 3} more` : ''} (${refusalReason(access)})`);
  },

  /** The ids among `employeeIds` the viewer may act on (for pickers). */
  async actableIds(access: ResolvedAccess, employeeIds: number[]): Promise<Set<number>> {
    if (access.all) return new Set(employeeIds);
    const ranks = await load(employeeIds, false);
    return new Set(employeeIds.filter((employeeId) => mayActOnRank(access, employeeId, ranks.get(employeeId) ?? RANK.member)));
  },

  /** Roles and accounts changed: forget what was read. */
  forget() { memory.clear(); },
};
