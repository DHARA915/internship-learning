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
  /** Edit/delete only for the entry's own employee — a project manager's Team tab is read only. */
  can: { edit: boolean; delete: boolean };
}

export interface TimesheetPage { data: Timesheet[]; total: number; page: number; per_page: number }

/** `view`: "own" (the entries you logged yourself) or, for a project's manager, "team" (every entry logged in a project they manage). */
export interface TimesheetParams {
  search?: string; project_id?: number; task_id?: number; date_from?: string; date_to?: string; view?: 'own' | 'team'; page: number; per_page: number;
}

export interface TimesheetCreateBody { task_id: number; date: string; hours: number; note: string | null }

export type TimesheetUpdateBody = Omit<TimesheetCreateBody, 'task_id'>;
