import { db } from '../../config/database.js';
import { EMPLOYEE_NAME, escapeLike } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Timesheet } from '../../types/project/project.types.js';
import type { TimesheetQuery } from '../../validators/project/project.timesheet.validator.js';

const COLUMNS = [
  't.id', 't.task_id', 'tk.title as task_title', 'tk.project_id', 'p.title as project_title', 't.employee_id',
  db.raw("trim(concat(e.first_name, ' ', coalesce(e.last_name, ''))) as employee_name"), 't.date', 't.hours', 't.note', 't.created_at',
];

function base() {
  return db('timesheets as t').join('tasks as tk', 'tk.id', 't.task_id').join('projects as p', 'p.id', 'tk.project_id').join('employees as e', 'e.id', 't.employee_id').select(...COLUMNS);
}

/**
 * "own" tab: only this employee's own logged entries, whatever project they are in. That holds for HR too (scope "all"): their "My Timesheets"
 * is the hours they logged themselves, not the company's. "team" tab: read-only oversight of every entry logged against a task in a project
 * they manage, excluding their own entries (already on the "own" tab); a scope-"all" viewer sees everything there.
 * A login with no employee record (the Super Admin) has no entries of its own, so it keeps seeing every entry in its single view.
 */
function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx, view: 'own' | 'team') {
  if (ctx.scope === 'all' && (view === 'team' || ctx.employeeId === null)) return query;
  const employeeId = ctx.employeeId ?? -1;
  if (view === 'team') {
    return query.whereExists(db('project_members as pm').whereRaw('pm.project_id = tk.project_id').andWhere('pm.employee_id', employeeId).andWhere('pm.role', 'manager')).whereNot('t.employee_id', employeeId);
  }
  return query.where('t.employee_id', employeeId);
}

export const timesheetRepository = {
  async list(ctx: ScopeCtx, filters: TimesheetQuery): Promise<{ rows: Timesheet[]; total: number }> {
    const query = applyScope(base(), ctx, filters.view);
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((condition) => condition.whereILike('tk.title', like).orWhereRaw(`${EMPLOYEE_NAME} ilike ?`, [like]));
    }
    if (filters.project_id) query.where('tk.project_id', filters.project_id);
    if (filters.task_id) query.where('t.task_id', filters.task_id);
    if (filters.date_from) query.where('t.date', '>=', filters.date_from);
    if (filters.date_to) query.where('t.date', '<=', filters.date_to);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('t.id').as('found')),
      query.clone().orderBy('t.date', 'desc').orderBy('t.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Timesheet[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number, ctx?: ScopeCtx): Promise<Timesheet | undefined> {
    const query = base().where('t.id', id);
    if (!ctx) return query.first() as unknown as Promise<Timesheet | undefined>;
    // Opening one entry (unlike the list's tabs) allows either reach: the viewer's own entries, or the ones in a project they manage.
    if (ctx.scope === 'all') return query.first() as unknown as Promise<Timesheet | undefined>;
    const employeeId = ctx.employeeId ?? -1;
    query.where((condition) => {
      condition.where('t.employee_id', employeeId)
        .orWhereExists(db('project_members as pm').whereRaw('pm.project_id = tk.project_id').andWhere('pm.employee_id', employeeId).andWhere('pm.role', 'manager'));
    });
    return query.first() as unknown as Promise<Timesheet | undefined>;
  },

  async create(input: { task_id: number; date: string; hours: number; note: string | null }, employeeId: number, userId: number): Promise<number> {
    const [created] = await db('timesheets').insert({ ...input, employee_id: employeeId, created_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: { date: string; hours: number; note: string | null }): Promise<void> {
    await db('timesheets').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('timesheets').where({ id }).delete();
  },
};
