import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Project } from '../../types/project/project.types.js';
import type { ProjectQuery } from '../../validators/project/project.project.validator.js';

const COLUMNS = [
  'p.id', 'p.title', 'p.description', 'p.start_date', 'p.end_date', 'p.status', 'p.created_at',
  db.raw("coalesce((select array_agg(pm.employee_id) from project_members pm where pm.project_id = p.id and pm.role = 'manager'), '{}') as manager_ids"),
  db.raw("coalesce((select array_agg(pm.employee_id) from project_members pm where pm.project_id = p.id and pm.role = 'member'), '{}') as member_ids"),
  db.raw('(select count(*)::int from project_members pm where pm.project_id = p.id) as member_count'),
];

function base() {
  return db('projects as p').select(...COLUMNS);
}

/**
 * "own" tab: only projects the signed-in employee is a member of (manager or plain member). "team" tab (a reporting manager's "direct_reports"
 * scope): projects where one of their direct reports is a member instead — their own projects stay on the "own" tab, never duplicated here.
 */
function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx, view: 'own' | 'team') {
  const employeeId = ctx.employeeId ?? -1;
  if (view === 'team' && ctx.scope !== 'own') {
    return query.whereExists(
      db('project_members as pm').whereRaw('pm.project_id = p.id').whereIn('pm.employee_id', db('employee_work_info').select('employee_id').where('reporting_manager_id', employeeId)),
    ).whereNotExists(db('project_members as pm2').whereRaw('pm2.project_id = p.id').andWhere('pm2.employee_id', employeeId));
  }
  if (ctx.scope === 'all') return query;
  return query.whereExists(db('project_members as pm').whereRaw('pm.project_id = p.id').andWhere('pm.employee_id', employeeId));
}

export const projectRepository = {
  async list(ctx: ScopeCtx, filters: ProjectQuery): Promise<{ rows: Project[]; total: number }> {
    const query = applyScope(base(), ctx, filters.view);
    if (filters.search) query.whereILike('p.title', escapeLike(filters.search));
    if (filters.status) query.where('p.status', filters.status);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('p.id').as('found')),
      query.clone().orderBy('p.created_at', 'desc').orderBy('p.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Project[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number, ctx?: ScopeCtx): Promise<Project | undefined> {
    const query = base().where('p.id', id);
    if (!ctx) return query.first() as unknown as Promise<Project | undefined>;
    // Opening one project (unlike the list's tabs) allows either reach: the viewer's own projects, or (with "direct_reports" scope) their team's.
    const employeeId = ctx.employeeId ?? -1;
    if (ctx.scope === 'all') return query.first() as unknown as Promise<Project | undefined>;
    query.where((condition) => {
      condition.whereExists(db('project_members as pm').whereRaw('pm.project_id = p.id').andWhere('pm.employee_id', employeeId));
      if (ctx.scope === 'direct_reports') {
        condition.orWhereExists(db('project_members as pm').whereRaw('pm.project_id = p.id').whereIn('pm.employee_id', db('employee_work_info').select('employee_id').where('reporting_manager_id', employeeId)));
      }
    });
    return query.first() as unknown as Promise<Project | undefined>;
  },

  /** The creator is the project's one manager, fixed forever — never sent by the client, never editable afterwards. */
  async create(input: { title: string; description: string | null; start_date: string | null; end_date: string | null; status: string }, managerId: number, memberIds: number[], userId: number): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('projects').insert({ ...input, created_by: userId }).returning('id');
      const id = created.id as number;
      await trx('project_members').insert({ project_id: id, employee_id: managerId, role: 'manager' });
      await setMembers(trx, id, memberIds);
      return id;
    });
  },

  /** Replaces only the plain members: the manager row is never touched here (there is no path to change it). */
  async update(id: number, input: { title: string; description: string | null; start_date: string | null; end_date: string | null; status: string }, memberIds: number[]): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('projects').where({ id }).update({ ...input, updated_at: trx.fn.now() });
      await setMembers(trx, id, memberIds);
    });
  },

  async remove(id: number): Promise<void> {
    await db('projects').where({ id }).delete();
  },

  /** What deleting this project would affect: its members, tasks (with their subtasks) and milestones, all removed with it. */
  async usage(id: number): Promise<{ memberCount: number; taskCount: number; milestoneCount: number }> {
    const [members, tasks, milestones] = await Promise.all([
      db('project_members').where({ project_id: id }).count<{ count: string }[]>('id as count').first(),
      db('tasks').where({ project_id: id }).count<{ count: string }[]>('id as count').first(),
      db('milestones').where({ project_id: id }).count<{ count: string }[]>('id as count').first(),
    ]);
    return { memberCount: Number(members?.count ?? 0), taskCount: Number(tasks?.count ?? 0), milestoneCount: Number(milestones?.count ?? 0) };
  },

  async employeesExist(ids: number[]): Promise<Set<number>> {
    if (!ids.length) return new Set();
    return new Set((await db('employees').whereIn('id', ids).where('is_active', true).pluck('id')) as number[]);
  },

  async exists(id: number): Promise<boolean> {
    return !!(await db('projects').where({ id }).first('id'));
  },

  /** Whether this employee is a member (manager or plain) of this project — checked before letting an "own" scope actor add something (a task, a milestone) to it. */
  async isMember(projectId: number, employeeId: number): Promise<boolean> {
    return !!(await db('project_members').where({ project_id: projectId, employee_id: employeeId }).first('id'));
  },

  /** Whether this employee is specifically the project's manager (not just a plain member) — the project itself, and its tasks, can only be fully edited or deleted by this person. */
  async isManager(projectId: number, employeeId: number): Promise<boolean> {
    return !!(await db('project_members').where({ project_id: projectId, employee_id: employeeId, role: 'manager' }).first('id'));
  },

  /** Every project id this employee manages — used to widen a manager's view into their project's tasks, milestones and timesheets. */
  async managedProjectIds(employeeId: number): Promise<number[]> {
    return (await db('project_members').where({ employee_id: employeeId, role: 'manager' }).pluck('project_id')) as number[];
  },
};

/** Replaces a project's plain members in one go (never its manager row): delete-all-then-insert, inside the caller's transaction. */
async function setMembers(trx: Knex.Transaction, projectId: number, memberIds: number[]): Promise<void> {
  await trx('project_members').where({ project_id: projectId, role: 'member' }).delete();
  if (memberIds.length) await trx('project_members').insert(memberIds.map((employee_id) => ({ project_id: projectId, employee_id, role: 'member' })));
}
