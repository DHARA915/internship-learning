import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Milestone } from '../../types/project/project.types.js';
import type { MilestoneQuery } from '../../validators/project/project.milestone.validator.js';

const COLUMNS = ['m.id', 'm.project_id', 'p.title as project_title', 'm.title', 'm.description', 'm.due_date', 'm.status', 'm.created_by', 'm.created_at'];

function base() {
  return db('milestones as m').join('projects as p', 'p.id', 'm.project_id').select(...COLUMNS);
}

/**
 * "own" tab: every milestone of a project the viewer belongs to, manager or plain member (nothing is hidden between members — everyone
 * sees everyone's milestones). "team" tab: narrows that to only the projects the viewer manages, for a focused view of their own
 * project(s) — a strict subset of "own", never wider. "all" scope (the Super Admin) is unfiltered regardless of the tab.
 */
function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx, view: 'own' | 'team' = 'own') {
  if (ctx.scope !== 'own') return query;
  const employeeId = ctx.employeeId ?? -1;
  const member = db('project_members as pm').whereRaw('pm.project_id = m.project_id').andWhere('pm.employee_id', employeeId);
  return query.whereExists(view === 'team' ? member.clone().andWhere('pm.role', 'manager') : member);
}

export const milestoneRepository = {
  async list(ctx: ScopeCtx, filters: MilestoneQuery): Promise<{ rows: Milestone[]; total: number }> {
    const query = applyScope(base(), ctx, filters.view);
    if (filters.search) query.whereILike('m.title', escapeLike(filters.search));
    if (filters.project_id) query.where('m.project_id', filters.project_id);
    if (filters.status) query.where('m.status', filters.status);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('m.id').as('found')),
      query.clone().orderBy('m.due_date', 'asc').orderBy('m.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Milestone[], total: Number(counted[0]?.count ?? 0) };
  },

  /** Opening one milestone always allows the broader "own" (project-membership) reach, whichever tab it was found from. */
  async findById(id: number, ctx?: ScopeCtx): Promise<Milestone | undefined> {
    const query = base().where('m.id', id);
    return (ctx ? applyScope(query, ctx, 'own') : query).first() as unknown as Promise<Milestone | undefined>;
  },

  async create(input: { project_id: number; title: string; description: string | null; due_date: string | null; status: string }, userId: number): Promise<number> {
    const [created] = await db('milestones').insert({ ...input, created_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: { title: string; description: string | null; due_date: string | null; status: string }): Promise<void> {
    await db('milestones').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('milestones').where({ id }).delete();
  },
};
