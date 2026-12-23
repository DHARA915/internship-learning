import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { ProjectDashboard, TaskStatus } from '../../types/project/project.types.js';

export type DashboardView = 'own' | 'team';

/** A project the viewer manages ("team") or belongs to at all ("own"); unfiltered for a company-wide ("all" scope) viewer. */
function projectsScope(query: Knex.QueryBuilder, view: DashboardView, ctx: ScopeCtx): Knex.QueryBuilder {
  if (ctx.scope === 'all') return query;
  const employeeId = ctx.employeeId ?? -1;
  const member = db('project_members as pm').whereRaw('pm.project_id = p.id').andWhere('pm.employee_id', employeeId);
  return query.whereExists(view === 'team' ? member.clone().andWhere('pm.role', 'manager') : member);
}

/** A task assigned to the viewer ("own") or in a project they manage ("team"); unfiltered for "all" scope. */
function tasksScope(query: Knex.QueryBuilder, view: DashboardView, ctx: ScopeCtx): Knex.QueryBuilder {
  if (ctx.scope === 'all') return query;
  const employeeId = ctx.employeeId ?? -1;
  if (view === 'team') return query.whereExists(db('project_members as pm').whereRaw('pm.project_id = t.project_id').andWhere('pm.employee_id', employeeId).andWhere('pm.role', 'manager'));
  return query.where('t.assignee_id', employeeId);
}

/** A milestone of a project the viewer belongs to ("own") or manages ("team"); unfiltered for "all" scope. */
function milestonesScope(query: Knex.QueryBuilder, view: DashboardView, ctx: ScopeCtx): Knex.QueryBuilder {
  if (ctx.scope === 'all') return query;
  const employeeId = ctx.employeeId ?? -1;
  const member = db('project_members as pm').whereRaw('pm.project_id = m.project_id').andWhere('pm.employee_id', employeeId);
  return query.whereExists(view === 'team' ? member.clone().andWhere('pm.role', 'manager') : member);
}

/** An hour the viewer logged themselves ("own") or logged against a project they manage ("team"); unfiltered for "all" scope. */
function hoursScope(query: Knex.QueryBuilder, view: DashboardView, ctx: ScopeCtx): Knex.QueryBuilder {
  if (ctx.scope === 'all') return query;
  const employeeId = ctx.employeeId ?? -1;
  if (view === 'team') return query.whereExists(db('project_members as pm').whereRaw('pm.project_id = tk.project_id').andWhere('pm.employee_id', employeeId).andWhere('pm.role', 'manager'));
  return query.where('t.employee_id', employeeId);
}

/**
 * Project → Dashboard: the numbers behind the cards, charts and lists. "own" is the viewer's own work (tasks assigned to them, hours they
 * logged, projects/milestones they belong to); "team" is a project manager's view (every project they manage, whoever did the work); an
 * "all" scope viewer (the Super Admin) always sees the company, whatever the view says.
 */
export const projectDashboardRepository = {
  async projectCounts(view: DashboardView, ctx: ScopeCtx): Promise<ProjectDashboard['projects']> {
    const [active] = await projectsScope(db('projects as p').where('p.status', 'ongoing'), view, ctx).count<{ count: string }[]>('p.id as count');
    const [total] = await projectsScope(db('projects as p'), view, ctx).count<{ count: string }[]>('p.id as count');
    return { active: Number(active?.count ?? 0), total: Number(total?.count ?? 0) };
  },

  async taskCounts(view: DashboardView, ctx: ScopeCtx): Promise<ProjectDashboard['tasks']> {
    const [total] = await tasksScope(db('tasks as t'), view, ctx).count<{ count: string }[]>('t.id as count');
    const [done] = await tasksScope(db('tasks as t').where('t.status', 'done'), view, ctx).count<{ count: string }[]>('t.id as count');
    return { total: Number(total?.count ?? 0), done: Number(done?.count ?? 0) };
  },

  async overdueTaskCount(today: string, view: DashboardView, ctx: ScopeCtx): Promise<number> {
    const [row] = await tasksScope(db('tasks as t').where('t.due_date', '<', today).whereNot('t.status', 'done'), view, ctx).count<{ count: string }[]>('t.id as count');
    return Number(row?.count ?? 0);
  },

  async hoursLogged(monthStart: string, view: DashboardView, ctx: ScopeCtx): Promise<ProjectDashboard['hours_logged']> {
    const base = () => db('timesheets as t').join('tasks as tk', 'tk.id', 't.task_id');
    const [total] = await hoursScope(base(), view, ctx).sum<{ sum: string | null }[]>('t.hours as sum');
    const [thisMonth] = await hoursScope(base().where('t.date', '>=', monthStart), view, ctx).sum<{ sum: string | null }[]>('t.hours as sum');
    return { this_month: Number(thisMonth?.sum ?? 0), total: Number(total?.sum ?? 0) };
  },

  /** Tasks grouped by status, inside the view's reach. */
  async taskStatusBreakdown(view: DashboardView, ctx: ScopeCtx): Promise<ProjectDashboard['task_status']> {
    const rows: { status: string; count: number }[] = await tasksScope(db('tasks as t'), view, ctx).groupBy('t.status').select('t.status', db.raw('count(t.id)::int as count'));
    return rows.map((row) => ({ status: row.status as TaskStatus, count: Number(row.count) }));
  },

  /** Hours logged per month of the year, inside the view's reach. */
  async hoursByMonth(from: string, to: string, view: DashboardView, ctx: ScopeCtx): Promise<{ month: number; hours: number }[]> {
    const rows: { month: number; hours: number }[] = await hoursScope(db('timesheets as t').join('tasks as tk', 'tk.id', 't.task_id').whereBetween('t.date', [from, to]), view, ctx)
      .groupByRaw('extract(month from t.date)').select(db.raw('extract(month from t.date)::int as month'), db.raw('coalesce(sum(t.hours), 0)::float as hours'));
    return rows.map((row) => ({ month: Number(row.month), hours: Number(row.hours) }));
  },

  async upcomingMilestones(today: string, view: DashboardView, ctx: ScopeCtx): Promise<ProjectDashboard['upcoming_milestones']> {
    return milestonesScope(db('milestones as m').join('projects as p', 'p.id', 'm.project_id')
      .where('m.status', 'pending').whereNotNull('m.due_date').where('m.due_date', '>=', today), view, ctx)
      .orderBy('m.due_date', 'asc').limit(6)
      .select('m.id', 'm.title', 'p.title as project_title', 'm.due_date') as unknown as Promise<ProjectDashboard['upcoming_milestones']>;
  },

  async overdueTaskList(today: string, view: DashboardView, ctx: ScopeCtx): Promise<ProjectDashboard['overdue_task_list']> {
    return tasksScope(db('tasks as t').join('projects as p', 'p.id', 't.project_id')
      .whereNotNull('t.due_date').where('t.due_date', '<', today).whereNot('t.status', 'done'), view, ctx)
      .orderBy('t.due_date', 'asc').limit(6)
      .select('t.id', 't.title', 'p.title as project_title', 't.due_date') as unknown as Promise<ProjectDashboard['overdue_task_list']>;
  },
};
