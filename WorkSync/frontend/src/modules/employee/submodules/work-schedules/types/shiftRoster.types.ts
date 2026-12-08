export type RosterSource = 'roster' | 'request' | 'rotation' | 'regular';

export interface RosterCell {
  date: string;
  shift_id: number | null;
  shift_name: string | null;
  /** A day off. */
  off: boolean;
  /** Why the cell shows this shift: a roster change, an approved request, a rotation, or the employee's own shift. */
  source: RosterSource;
  start_time: string | null;
  end_time: string | null;
}

export interface RosterEmployee { id: number; name: string; badge_id: string | null; photo_url: string | null; is_active: boolean; department: string | null; job_position: string | null }
export interface RosterRow { employee: RosterEmployee; cells: RosterCell[] }

export interface ShiftRoster {
  date_from: string;
  date_to: string;
  days: string[];
  rows: RosterRow[];
  total: number;
  page: number;
  per_page: number;
  shifts: { id: number; name: string }[];
  /** Employees whose days the user may change, and the first day that can be changed (today). */
  editable_ids: number[];
  editable_from: string;
}

export interface ShiftRosterParams {
  date_from?: string;
  date_to?: string;
  name_or_badge?: string;
  employee_id?: string;
  company_id?: string;
  department_id?: string;
  job_position_id?: string;
  job_role_id?: string;
  shift_id?: string;
  work_type_id?: string;
  reporting_manager_id?: string;
  /** Export: only these employees (comma-separated ids). */
  ids?: string;
  page?: number;
  per_page?: number;
}

export interface ShiftRosterEntryInput {
  employee_id: number;
  date_from: string;
  date_to?: string | null;
  /** null = day off. */
  shift_id: number | null;
  /** Remove the change: back to the normal shift. */
  clear?: boolean;
}
