import { db } from '../../config/database.js';
import { EMPLOYEE_NAME, escapeLike } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Subtask, Task } from '../../types/project/project.types.js';
import type { TaskQuery } from '../../validators/project/project.task.validator.js';

const COLUMNS = [
  't.id', 't.project_id', 'p.title as project_title', 't.title', 't.description', 't.status', 't.priority', 't.assignee_id',
  db.raw("trim(concat(e.first_name, ' ', coalesce(e.last_name, ''))) as assignee_name"), 't.due_date', 't.created_at',
  db.raw('(select count(*)::int from subtasks s where s.task_id = t.id) as subtask_count'),
  db.raw("(select count(*)::int from subtasks s where s.task_id = t.id and s.is_done) as subtask_done_count"),
];

function base() {
  return db('tasks as t').join('projects as p', 'p.id', 't.project_id').leftJoin('employees as e', 'e.id', 't.assignee_id').select(...COLUMNS);
}

/**
 * "own" tab: only tasks assigned to this employee, wherever the project (an assignee's own scope). "team" tab: every task of a project
 * they manage assigned to someone else — not their own (already on the "own" tab) — for a project's own manager to triage and assign
 * work. With "all" scope (HR) the "team" tab is every task in the company; a viewer with no employee record has no tasks of their own, so
 * they get every task on either tab.
 */
export function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx, view: 'own' | 'team') {
  if (ctx.scope === 'all' && (view === 'team' || ctx.employeeId === null)) return query;
  const employeeId = ctx.employeeId ?? -1;
  if (view === 'team') {
    return query.whereExists(db('project_members as pm').whereRaw('pm.project_id = t.project_id').andWhere('pm.employee_id', employeeId).andWhere('pm.role', 'manager'))
      .where((condition) => condition.whereNot('t.assignee_id', employeeId).orWhereNull('t.assignee_id'));
  }
  return query.where('t.assignee_id', employeeId);
}

export const taskRepository = {
  async list(ctx: ScopeCtx, filters: TaskQuery): Promise<{ rows: Task[]; total: number }> {
    const query = applyScope(base(), ctx, filters.view);
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((condition) => condition.whereILike('t.title', like).orWhereRaw(`${EMPLOYEE_NAME} ilike ?`, [like]));
    }
    if (filters.project_id) query.where('t.project_id', filters.project_id);
    if (filters.status) query.where('t.status', filters.status);
    if (filters.priority) query.where('t.priority', filters.priority);
    if (filters.assignee_id) query.where('t.assignee_id', filters.assignee_id);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('t.id').as('found')),
      query.clone().orderBy('t.created_at', 'desc').orderBy('t.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Task[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number, ctx?: ScopeCtx): Promise<Task | undefined> {
    const query = base().where('t.id', id);
    if (!ctx) return query.first() as unknown as Promise<Task | undefined>;
    // Opening one task (unlike the list's tabs) allows either reach: assigned to the viewer, or in a project they manage.
    if (ctx.scope === 'all') return query.first() as unknown as Promise<Task | undefined>;
    const employeeId = ctx.employeeId ?? -1;
    query.where((condition) => {
      condition.where('t.assignee_id', employeeId)
        .orWhereExists(db('project_members as pm').whereRaw('pm.project_id = t.project_id').andWhere('pm.employee_id', employeeId).andWhere('pm.role', 'manager'));
    });
    return query.first() as unknown as Promise<Task | undefined>;
  },

  async create(input: { project_id: number; title: string; description: string | null; status: string; priority: string; assignee_id: number | null; due_date: string | null }, userId: number): Promise<number> {
    const [created] = await db('tasks').insert({ ...input, created_by: userId }).returning('id');
    return created.id as number;
  },

  /** The task's own manager edits its fields — never the status, which is the assignee's job through `updateStatus` below. */
  async update(id: number, input: { title: string; description: string | null; priority: string; assignee_id: number | null; due_date: string | null }): Promise<void> {
    await db('tasks').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  /** The Board drags a task to another column: only its status changes. */
  async updateStatus(id: number, status: string): Promise<void> {
    await db('tasks').where({ id }).update({ status, updated_at: db.fn.now() });
  },

  /** How many of this task's subtasks are still unchecked — moving a task to Done is refused while this is above 0. */
  async incompleteSubtaskCount(taskId: number): Promise<number> {
    const row = await db('subtasks').where({ task_id: taskId, is_done: false }).count<{ count: string }[]>('id as count').first();
    return Number(row?.count ?? 0);
  },

  async remove(id: number): Promise<void> {
    await db('tasks').where({ id }).delete();
  },

  /** What deleting this task would affect: its subtasks and any timesheet entries logged against it, both removed with it (database `ON DELETE CASCADE`). */
  async usage(id: number): Promise<{ subtaskCount: number; timesheetCount: number }> {
    const [subtaskRow, timesheetRow] = await Promise.all([
      db('subtasks').where({ task_id: id }).count<{ count: string }[]>('id as count').first(),
      db('timesheets').where({ task_id: id }).count<{ count: string }[]>('id as count').first(),
    ]);
    return { subtaskCount: Number(subtaskRow?.count ?? 0), timesheetCount: Number(timesheetRow?.count ?? 0) };
  },

  // --- Subtasks ---

  async listSubtasks(taskId: number): Promise<Subtask[]> {
    return db('subtasks').where({ task_id: taskId }).orderBy('id');
  },

  async findSubtaskById(id: number): Promise<Subtask | undefined> {
    return db('subtasks').where({ id }).first();
  },

  async createSubtask(taskId: number, title: string): Promise<number> {
    const [created] = await db('subtasks').insert({ task_id: taskId, title }).returning('id');
    return created.id as number;
  },

  async updateSubtask(id: number, input: { title?: string; is_done?: boolean }): Promise<void> {
    await db('subtasks').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  async removeSubtask(id: number): Promise<void> {
    await db('subtasks').where({ id }).delete();
  },
};
