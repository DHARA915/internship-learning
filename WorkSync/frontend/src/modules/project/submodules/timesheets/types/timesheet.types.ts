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
}

export interface TimesheetPage { data: Timesheet[]; total: number; page: number; per_page: number }

export interface TimesheetParams { project_id?: number; task_id?: number; page: number; per_page: number }

export interface TimesheetCreateBody { task_id: number; date: string; hours: number; note: string | null }

export type TimesheetUpdateBody = Omit<TimesheetCreateBody, 'task_id'>;
