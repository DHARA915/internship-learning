import { db } from '../../config/database.js';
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

/** "own": only this employee's own logged entries, whatever project they are in — cross-project totals belong to the Dashboard. */
function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx) {
  if (ctx.scope !== 'own') return query;
  return query.where('t.employee_id', ctx.employeeId ?? -1);
}

export const timesheetRepository = {
  async list(ctx: ScopeCtx, filters: TimesheetQuery): Promise<{ rows: Timesheet[]; total: number }> {
    const query = applyScope(base(), ctx);
    if (filters.project_id) query.where('tk.project_id', filters.project_id);
    if (filters.task_id) query.where('t.task_id', filters.task_id);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('t.id').as('found')),
      query.clone().orderBy('t.date', 'desc').orderBy('t.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Timesheet[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number, ctx?: ScopeCtx): Promise<Timesheet | undefined> {
    const query = base().where('t.id', id);
    return (ctx ? applyScope(query, ctx) : query).first() as unknown as Promise<Timesheet | undefined>;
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
