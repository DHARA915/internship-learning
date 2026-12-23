import { PERMISSION_KEYS } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { projectDashboardRepository as repo, type DashboardView } from '../../repositories/project/project.dashboard.repository.js';
import type { ProjectDashboard } from '../../types/project/project.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ProjectDashboardQuery } from '../../validators/project/project.dashboard.validator.js';

const keys = PERMISSION_KEYS;

/**
 * Project → Dashboard: "own" is the viewer's own work (tasks assigned to them, hours they logged, the projects and milestones they belong
 * to); a project manager (or HR) also gets a "team" view — every project they manage, whoever did the work. An "all" scope (the Super Admin) always sees
 * the company, whatever the tab says. The "team" tab is gated on `project.create` (a project-manager fact), never the dashboard key's own
 * scope, since that scope is "own" for a reporting manager too — see this module's own permissions file.
 */
export const projectDashboardService = {
  async get(access: ResolvedAccess, query: ProjectDashboardQuery, now = new Date()): Promise<ProjectDashboard> {
    const ctx = accessService.require(access, keys.projectDashboard.view);
    const mayManageProjects = accessService.can(access, keys.project.create);
    const view: DashboardView = mayManageProjects && query.view === 'team' ? 'team' : 'own';
    const today = dayOf(now);
    const year = Number(today.slice(0, 4));
    const monthStart = `${today.slice(0, 7)}-01`;
    const [projects, tasks, overdueTasks, hoursLogged, taskStatus, hoursByMonth, upcomingMilestones, overdueTaskList] = await Promise.all([
      repo.projectCounts(view, ctx), repo.taskCounts(view, ctx), repo.overdueTaskCount(today, view, ctx), repo.hoursLogged(monthStart, view, ctx), repo.taskStatusBreakdown(view, ctx),
      repo.hoursByMonth(`${year}-01-01`, `${year}-12-31`, view, ctx), repo.upcomingMilestones(today, view, ctx), repo.overdueTaskList(today, view, ctx),
    ]);
    return {
      view: ctx.scope === 'all' ? 'all' : view, today, projects, tasks, overdue_tasks: overdueTasks, hours_logged: hoursLogged, task_status: taskStatus,
      year: { year, hours_by_month: hoursByMonth }, upcoming_milestones: upcomingMilestones, overdue_task_list: overdueTaskList,
    };
  },
};
