import type { TaskStatus } from '../../tasks/types/task.types';

export interface UpcomingMilestone { id: number; title: string; project_title: string; due_date: string }
export interface OverdueTask { id: number; title: string; project_title: string; due_date: string }

/** Project → Dashboard: active projects, tasks, hours logged and the lists below, scoped by `view`. */
export interface ProjectDashboard {
  /** "own" (the viewer's own work), "team" (every project they manage) or "all" (the Super Admin, company-wide — the tab is ignored). */
  view: 'own' | 'team' | 'all';
  today: string;
  projects: { active: number; total: number };
  tasks: { total: number; done: number };
  overdue_tasks: number;
  hours_logged: { this_month: number; total: number };
  task_status: { status: TaskStatus; count: number }[];
  year: { year: number; hours_by_month: { month: number; hours: number }[] };
  upcoming_milestones: UpcomingMilestone[];
  overdue_task_list: OverdueTask[];
}
