import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('project');

// Rows of the role editor, in sidebar order. Each submodule adds its own rows here as it is built.
feature('Dashboard', 'dashboard', 'Project Dashboard (active projects, tasks, hours logged, upcoming milestones)', ['view']);
feature('Project', 'project', 'Projects (own = projects you are a member of; a manager also edits its members)', ['view', 'create', 'edit', 'delete']);
feature('Tasks', 'task', 'Tasks and Subtasks (own = tasks in the projects you are a member of)', ['view', 'create', 'edit', 'delete']);
feature('Milestones', 'milestone', 'Milestones (own = milestones of the projects you are a member of)', ['view', 'create', 'edit', 'delete']);
feature('Timesheets', 'timesheet', 'Timesheets (own = your own logged hours; HR sees and manages everyone\'s)', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. PROJECT_KEYS.project.create → 'project.project.create'. */
const PROJECT_KEYS = {
  projectDashboard: { view: 'project.dashboard.view' },
  project: { view: 'project.project.view', create: 'project.project.create', edit: 'project.project.edit', delete: 'project.project.delete' },
  task: { view: 'project.task.view', create: 'project.task.create', edit: 'project.task.edit', delete: 'project.task.delete' },
  milestone: { view: 'project.milestone.view', create: 'project.milestone.create', edit: 'project.milestone.edit', delete: 'project.milestone.delete' },
  timesheet: { view: 'project.timesheet.view', create: 'project.timesheet.create', edit: 'project.timesheet.edit', delete: 'project.timesheet.delete' },
} as const;

/**
 * Project data belongs to its members, not the whole company, so an ordinary employee only sees projects they are a member of ("own": filtered by
 * `project_members`). A reporting manager also opens and edits projects for their team (still "own": the projects they are a member of, as manager or not).
 * HR executive and HR manager see and manage every project company-wide ("all"); HR manager and Admin also delete.
 *
 * Tasks (and their subtasks, which take the same key) are day-to-day work, not administration: every member of a project — plain employee included —
 * may create and edit its tasks, add subtasks and tick them off. Deleting a task is a bigger step, left to a reporting manager or above.
 * Milestones follow the Project tier instead: planning checkpoints for a project, not day-to-day work, so a plain employee only views them.
 *
 * Timesheets: "own" always means "the entries I logged myself" (scoped by `employee_id`, not project membership) — an employee and a reporting
 * manager see and manage only their own logged hours, whatever project they are in; cross-project totals belong to the Dashboard, not this list.
 * HR holds "all" scope for company-wide correction and oversight.
 *
 * Dashboard: company-wide operational overview for HR only (no "own" grant, so there is no view toggle, same as the Recruitment dashboard) —
 * every number on it (active projects, tasks, overdue tasks, hours logged) is already visible per-project on the other pages; the Dashboard
 * just totals them for HR, not a second personal view of data an employee or manager already sees in Projects/Tasks/Milestones/Timesheets.
 */
export const projectPermissions: ModuleDef<typeof PROJECT_KEYS> = {
  key: 'project',
  label: 'Project',
  features,
  keys: PROJECT_KEYS,
  defaultGrants: {
    employee: grant('own', [...keysOf('project', ['view']), ...keysOf('task', ['view', 'create', 'edit']), ...keysOf('milestone', ['view']), ...keysOf('timesheet')]),
    reporting_manager: grant('own', [...keysOf('project', ['view', 'create', 'edit']), ...keysOf('task'), ...keysOf('milestone'), ...keysOf('timesheet')]),
    hr_executive: grant('all', [...keysOf('dashboard'), ...keysOf('project', ['view', 'create', 'edit']), ...keysOf('task', ['view', 'create', 'edit']), ...keysOf('milestone', ['view', 'create', 'edit']), ...keysOf('timesheet', ['view', 'create', 'edit'])]),
    hr_manager: grant('all', [...keysOf('dashboard'), ...keysOf('project'), ...keysOf('task'), ...keysOf('milestone'), ...keysOf('timesheet')]),
  },
};
