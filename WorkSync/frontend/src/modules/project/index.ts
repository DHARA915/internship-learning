// Public API of the project module — import from '@/modules/project' only.
export { projectRoutes } from './project.routes';
export { projectService } from './submodules/projects/services/project.service';
export type { Project, ProjectBody, ProjectPage, ProjectParams, ProjectStatus } from './submodules/projects/types/project.types';
export { taskService } from './submodules/tasks/services/task.service';
export type { Subtask, Task, TaskCreateBody, TaskPage, TaskParams, TaskPriority, TaskStatus, TaskUpdateBody } from './submodules/tasks/types/task.types';
export { milestoneService } from './submodules/milestones/services/milestone.service';
export type { Milestone, MilestoneCreateBody, MilestonePage, MilestoneParams, MilestoneStatus, MilestoneUpdateBody } from './submodules/milestones/types/milestone.types';
export { timesheetService } from './submodules/timesheets/services/timesheet.service';
export type { Timesheet, TimesheetCreateBody, TimesheetPage, TimesheetParams, TimesheetUpdateBody } from './submodules/timesheets/types/timesheet.types';
export { projectDashboardService } from './submodules/dashboard/services/dashboard.service';
export type { ProjectDashboard } from './submodules/dashboard/types/dashboard.types';
