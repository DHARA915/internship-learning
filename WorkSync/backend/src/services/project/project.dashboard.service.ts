import { PERMISSION_KEYS } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { projectDashboardRepository as repo } from '../../repositories/project/project.dashboard.repository.js';
import type { ProjectDashboard } from '../../types/project/project.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

const keys = PERMISSION_KEYS;

/** Project → Dashboard: active projects, tasks, hours logged and the lists below. HR only, company-wide. */
export const projectDashboardService = {
  async get(access: ResolvedAccess, now = new Date()): Promise<ProjectDashboard> {
    accessService.require(access, keys.projectDashboard.view);
    const today = dayOf(now);
    const year = Number(today.slice(0, 4));
    const monthStart = `${today.slice(0, 7)}-01`;
    const [projects, tasks, overdueTasks, hoursLogged, taskStatus, hoursByMonth, upcomingMilestones, overdueTaskList] = await Promise.all([
      repo.projectCounts(), repo.taskCounts(), repo.overdueTaskCount(today), repo.hoursLogged(monthStart), repo.taskStatusBreakdown(),
      repo.hoursByMonth(`${year}-01-01`, `${year}-12-31`), repo.upcomingMilestones(today), repo.overdueTaskList(today),
    ]);
    return {
      today, projects, tasks, overdue_tasks: overdueTasks, hours_logged: hoursLogged, task_status: taskStatus,
      year: { year, hours_by_month: hoursByMonth }, upcoming_milestones: upcomingMilestones, overdue_task_list: overdueTaskList,
    };
  },
};
