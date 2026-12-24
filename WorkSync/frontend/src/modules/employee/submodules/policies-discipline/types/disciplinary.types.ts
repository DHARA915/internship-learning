export interface DisciplinaryEmployee { id: number; name: string; badge_id: string | null; photo_url: string | null }
export type ActionKind = 'warning' | 'suspension' | 'dismissal';

/** One row of Employee → Policies & Discipline → Disciplinary Actions. */
export interface DisciplinaryAction {
  id: number;
  action_type_id: number;
  action_name: string;
  action_type: ActionKind;
  /** From the action type: the employees can't sign in while it runs. */
  block_login: boolean;
  description: string;
  start_date: string;
  unit_in: 'days' | 'hours' | null;
  days: number | null;
  hours: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  created_at: string;
  /** Everyone on the action, including employees the viewer can't see. */
  employee_count: number;
  /** Only the employees the viewer may see. */
  employees: DisciplinaryEmployee[];
  /** What the viewer may do with it: they must look after everyone on it, so nobody takes an action off themselves. */
  can: { edit: boolean; delete: boolean };
}

export interface DisciplinaryKind { id: number; name: string; action_type: ActionKind; block_login: boolean }

/** An employee the picker offers, with the work info its filters use. */
export interface PickableEmployee extends DisciplinaryEmployee {
  department_id: number | null; job_position_id: number | null; company_id: number | null; work_type_id: number | null;
  shift_id: number | null; employee_type_id: number | null; job_role_id: number | null; date_joining: string | null;
}

export interface DisciplinaryOptions { action_types: DisciplinaryKind[]; employees: PickableEmployee[] }

export type DisciplinarySortKey = 'action' | 'start_date' | 'created';

export interface DisciplinaryListParams {
  search?: string;
  sort: DisciplinarySortKey;
  order: 'asc' | 'desc';
  employee_id?: string;
  action_type_id?: string;
  name_or_badge?: string;
  date_from?: string;
  date_to?: string;
  company_id?: string;
  department_id?: string;
  job_position_id?: string;
  job_role_id?: string;
  shift_id?: string;
  work_type_id?: string;
  reporting_manager_id?: string;
}

export interface DisciplinaryInput {
  employee_ids: number[];
  action_type_id: number;
  description: string;
  start_date: string;
  unit_in: 'days' | 'hours' | null;
  days: number | null;
  hours: string | null;
  /** Duplicate: copy the source action's file when no new one is chosen. */
  copy_attachment_from?: number;
  /** Edit: take the current file off. */
  remove_attachment?: boolean;
}
