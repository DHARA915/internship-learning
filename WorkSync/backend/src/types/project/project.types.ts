export const PROJECT_STATUSES = ['ongoing', 'on_hold', 'completed', 'cancelled'] as const;
/** A finished project takes no new tasks. */
export const FINISHED_PROJECT_STATUSES: readonly string[] = ['completed', 'cancelled'];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_MEMBER_ROLES = ['manager', 'member'] as const;
export type ProjectMemberRole = (typeof PROJECT_MEMBER_ROLES)[number];

/** Project → Projects: a piece of work with its own dates, status and members. */
export interface Project {
  id: number;
  title: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: ProjectStatus;
  manager_ids: number[];
  member_ids: number[];
  member_count: number;
  created_at: string;
  /** Edit/delete only for the project's own manager, whatever their system role. */
  can?: { edit: boolean; delete: boolean };
}

export const TASK_STATUSES = ['todo', 'in_progress', 'review', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/** Project → Tasks: one piece of work inside a project, with a status (the Board's fixed columns), priority, a single assignee and an optional due date. */
export interface Task {
  id: number;
  project_id: number;
  project_title: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: number | null;
  assignee_name: string | null;
  due_date: string | null;
  subtask_count: number;
  subtask_done_count: number;
  created_at: string;
  /** Full edit/delete only for the task's own project manager; status still moves for every project member. */
  can?: { edit: boolean; delete: boolean };
}

/** Project → Tasks: one step of a task's own checklist. */
export interface Subtask {
  id: number;
  task_id: number;
  title: string;
  is_done: boolean;
  created_at: string;
}

export const MILESTONE_STATUSES = ['pending', 'achieved', 'missed'] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

/** Project → Milestones: a dated checkpoint inside a project. */
export interface Milestone {
  id: number;
  project_id: number;
  project_title: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: MilestoneStatus;
  created_by: number | null;
  created_at: string;
  /** Edit/delete only for this milestone's own creator — even the project's manager just views another member's milestone. */
  can?: { edit: boolean; delete: boolean };
}

/** Project → Timesheets: hours an employee logged against one of a project's tasks, on one date. */
export interface Timesheet {
  id: number;
  task_id: number;
  task_title: string;
  project_id: number;
  project_title: string;
  employee_id: number;
  employee_name: string;
  date: string;
  hours: number;
  note: string | null;
  created_at: string;
  /** Edit/delete only for the entry's own employee — a project manager's wider view of their team's hours is read-only. */
  can?: { edit: boolean; delete: boolean };
}

/** Project → Dashboard: active projects, tasks, hours logged, the task-status breakdown and the lists below, scoped by `view`. */
export interface ProjectDashboard {
  /** "own" (the viewer's own work), "team" (every project they manage) or "all" (HR, company-wide — the tab is ignored). */
  view: 'own' | 'team' | 'all';
  today: string;
  projects: { active: number; total: number };
  tasks: { total: number; done: number };
  overdue_tasks: number;
  hours_logged: { this_month: number; total: number };
  task_status: { status: TaskStatus; count: number }[];
  year: { year: number; hours_by_month: { month: number; hours: number }[] };
  upcoming_milestones: { id: number; title: string; project_title: string; due_date: string }[];
  overdue_task_list: { id: number; title: string; project_title: string; due_date: string }[];
}
