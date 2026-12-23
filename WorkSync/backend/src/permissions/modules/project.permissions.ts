import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('project');

// Rows of the role editor, in sidebar order. Each submodule adds its own rows here as it is built.
feature('Dashboard', 'dashboard', 'Project Dashboard (own = your work; a project manager also gets a Team tab; all = everyone)', ['view']);
feature('Project', 'project', 'Projects (own = projects you are a member of; only its manager edits or deletes it)', ['view', 'create', 'edit', 'delete']);
feature('Tasks', 'task', 'Tasks and Subtasks (own = tasks in the projects you are a member of)', ['view', 'create', 'edit', 'delete']);
feature('Milestones', 'milestone', 'Milestones (own = milestones you belong to; only its manager creates, edits or deletes one)', ['view', 'create', 'edit', 'delete']);
feature('Timesheets', 'timesheet', 'Timesheets (own = your own logged hours, plus a manager also views their project\'s)', ['view', 'create', 'edit', 'delete']);

/** Typed keys used by routes and services, e.g. PROJECT_KEYS.project.create → 'project.project.create'. */
const PROJECT_KEYS = {
  projectDashboard: { view: 'project.dashboard.view' },
  project: { view: 'project.project.view', create: 'project.project.create', edit: 'project.project.edit', delete: 'project.project.delete' },
  task: { view: 'project.task.view', create: 'project.task.create', edit: 'project.task.edit', delete: 'project.task.delete' },
  milestone: { view: 'project.milestone.view', create: 'project.milestone.create', edit: 'project.milestone.edit', delete: 'project.milestone.delete' },
  timesheet: { view: 'project.timesheet.view', create: 'project.timesheet.create', edit: 'project.timesheet.edit', delete: 'project.timesheet.delete' },
} as const;

/** A project manager's job, whoever holds it: everything inside the projects they manage, and viewing the ones they were added to. */
const EVERYTHING_IN_OWN_PROJECTS = grant('own', [...keysOf('dashboard'), ...keysOf('project'), ...keysOf('task'), ...keysOf('milestone'), ...keysOf('timesheet')]);

/**
 * This module is handled mainly by a project's own manager and the plain members on it — the permission grants below are deliberately the
 * same shape for every role (reporting manager and HR alike); what sets a role apart is whether it may create a project at all.
 * Nobody but the Super Admin reaches beyond their own projects. Who may do what INSIDE a project it already reaches is decided in the service layer by the
 * person's row in `project_members` (`role`: 'manager' or 'member'), not by their system role — see `project.shared.ts`'s `assertIsManager`.
 *
 * Projects: creating one is reserved for a reporting manager, an HR executive or an HR manager — never a plain employee. Whoever creates a
 * project becomes its one manager, fixed forever (the form never offers to add a co-manager or hand it to someone else); members are chosen
 * from the whole company and stay freely editable by the manager. Every grant below is "own" (a project you are a member of, manager or
 * plain member), with no second "Team" tab for anyone: a reporting manager's oversight of their direct reports is an HR-ladder concept that
 * never fit this module (it is `project_members`, not the reporting line, that decides who manages what here), so "view" is plainly "own"
 * for every role, the same shape as create/edit/delete. The service layer narrows "edit/delete" further to the manager's own row: a plain
 * member — including an HR executive or manager who was only added as a member — can never edit or delete the project record, only view
 * it. HR (executive and manager alike) holds exactly what a reporting manager does: the projects they manage or were added to, nothing
 * company-wide — the one place in the whole app HR has no blanket administrative override. The two HR roles always change together here: the
 * HR manager's role is built on the HR executive's, so it can never see less (`20270222000001_hr_own_projects_only.ts`). Delete is "own" for every
 * role that may create a project (reporting manager, HR executive, HR manager alike): a project's own manager, whoever they are, deletes it
 * (cascading its members, tasks and milestones, behind the usual usage-count confirmation).
 *
 * Tasks: day-to-day work. The project's manager creates, fully edits and deletes its tasks, and only assigns them to that project's own
 * members (never the whole company); the assignee list is built from `project_members`, checked again on save. A task assigned to the
 * manager themselves is the exception: its assignee never edits or deletes it, only moves its status. Deleting a task is "own"
 * for every role that may create one (reporting manager, HR executive, HR manager alike), the same shape as Project's own delete grant.
 * Deleting cascades its subtasks and any timesheet entries logged against it (database `ON DELETE CASCADE`), both named in the usage-count
 * confirmation. Any project member — plain employee included — may change a task's
 * status (the Board's drag, or "Move to ...") through the dedicated `PUT /tasks/:id/status` endpoint, which is why "edit" stays granted at
 * "own" to an employee too: the service only requires the stricter "I am this project's manager" rule for the full edit/delete routes,
 * never for the status-only one. An employee holds no "create"/"delete" grant at all.
 *
 * Milestones: planning checkpoints, the project's manager's job like Project and Task — a plain member only views them (every milestone in
 * a project they belong to, nothing hidden between members), never creates, edits or deletes one. Delete is "own" for every role that may
 * create a project (reporting manager, HR executive, HR manager alike), the same shape as Project's and Task's own delete grants.
 *
 * Timesheets: "own" still means "the entries I logged myself" first — full CRUD, scoped by `employee_id`, in any project, and My Timesheets
 * shows only those to every role. On top of that,
 * the project's manager additionally VIEWS (never edits or deletes) every entry logged against a task in a project they manage, for
 * oversight of their team's hours; that widened view comes from the same "own" grant (the repository's own query decides it, the way
 * `assertCanCreateIn` already works elsewhere in this module), not a new scope.
 *
 * Dashboard: "own" means the same thing it does everywhere else — assignee-scoped tasks, hours I logged myself, projects I am a member of;
 * a "Team" tab (gated on holding project.create, like the Task and Timesheet tabs) adds up every project a reporting manager or HR actually
 * manages. This is deliberately "own" scope for the reporting manager, not "direct_reports": the Team tab is about projects a person
 * manages, a `project_members` fact, never the HR reporting line — see `project.dashboard.service.ts`. Only the Super Admin has
 * the company-wide view, with no tab.
 */
export const projectPermissions: ModuleDef<typeof PROJECT_KEYS> = {
  key: 'project',
  label: 'Project',
  features,
  keys: PROJECT_KEYS,
  defaultGrants: {
    employee: grant('own', [
      ...keysOf('dashboard'), ...keysOf('project', ['view']), ...keysOf('task', ['view', 'edit']),
      ...keysOf('milestone', ['view']), ...keysOf('timesheet'),
    ]),
    reporting_manager: EVERYTHING_IN_OWN_PROJECTS,
    hr_executive: EVERYTHING_IN_OWN_PROJECTS,
    hr_manager: EVERYTHING_IN_OWN_PROJECTS,
  },
};
