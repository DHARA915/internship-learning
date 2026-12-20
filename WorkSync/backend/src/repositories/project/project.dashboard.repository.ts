import { db } from '../../config/database.js';
import type { ProjectDashboard, TaskStatus } from '../../types/project/project.types.js';

/** Project → Dashboard: the numbers behind the cards, charts and lists. Company-wide; nothing here is scoped to an employee. */
export const projectDashboardRepository = {
  async projectCounts(): Promise<ProjectDashboard['projects']> {
    const [active] = await db('projects').where('status', 'ongoing').count<{ count: string }[]>('id as count');
    const [total] = await db('projects').count<{ count: string }[]>('id as count');
    return { active: Number(active?.count ?? 0), total: Number(total?.count ?? 0) };
  },

  async taskCounts(): Promise<ProjectDashboard['tasks']> {
    const [total] = await db('tasks').count<{ count: string }[]>('id as count');
    const [done] = await db('tasks').where('status', 'done').count<{ count: string }[]>('id as count');
    return { total: Number(total?.count ?? 0), done: Number(done?.count ?? 0) };
  },

  async overdueTaskCount(today: string): Promise<number> {
    const [row] = await db('tasks').where('due_date', '<', today).whereNot('status', 'done').count<{ count: string }[]>('id as count');
    return Number(row?.count ?? 0);
  },

  async hoursLogged(monthStart: string): Promise<ProjectDashboard['hours_logged']> {
    const [total] = await db('timesheets').sum<{ sum: string | null }[]>('hours as sum');
    const [thisMonth] = await db('timesheets').where('date', '>=', monthStart).sum<{ sum: string | null }[]>('hours as sum');
    return { this_month: Number(thisMonth?.sum ?? 0), total: Number(total?.sum ?? 0) };
  },

  /** Tasks grouped by status, across every project. */
  async taskStatusBreakdown(): Promise<ProjectDashboard['task_status']> {
    const rows = await db('tasks').groupBy('status').select('status', db.raw('count(id)::int as count'));
    return rows.map((row) => ({ status: row.status as TaskStatus, count: Number(row.count) }));
  },

  /** Hours logged per month of the year. */
  async hoursByMonth(from: string, to: string): Promise<{ month: number; hours: number }[]> {
    const rows = await db('timesheets').whereBetween('date', [from, to])
      .groupByRaw('extract(month from date)').select(db.raw('extract(month from date)::int as month'), db.raw('coalesce(sum(hours), 0)::float as hours'));
    return rows.map((row) => ({ month: Number(row.month), hours: Number(row.hours) }));
  },

  async upcomingMilestones(today: string): Promise<ProjectDashboard['upcoming_milestones']> {
    return db('milestones as m').join('projects as p', 'p.id', 'm.project_id')
      .where('m.status', 'pending').whereNotNull('m.due_date').where('m.due_date', '>=', today)
      .orderBy('m.due_date', 'asc').limit(6)
      .select('m.id', 'm.title', 'p.title as project_title', 'm.due_date') as unknown as Promise<ProjectDashboard['upcoming_milestones']>;
  },

  async overdueTaskList(today: string): Promise<ProjectDashboard['overdue_task_list']> {
    return db('tasks as t').join('projects as p', 'p.id', 't.project_id')
      .whereNotNull('t.due_date').where('t.due_date', '<', today).whereNot('t.status', 'done')
      .orderBy('t.due_date', 'asc').limit(6)
      .select('t.id', 't.title', 'p.title as project_title', 't.due_date') as unknown as Promise<ProjectDashboard['overdue_task_list']>;
  },
};
