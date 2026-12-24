export interface DisciplinaryEmployee { id: number; name: string; badge_id: string | null; photo_url: string | null }

/** One row of Employee → Policies & Discipline → Disciplinary Actions. */
export interface DisciplinaryAction {
  id: number;
  action_type_id: number;
  action_name: string;
  action_type: 'warning' | 'suspension' | 'dismissal';
  /** From the action type: employees on it can't sign in while it runs. */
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
  /** Only the employees the viewer's scope reaches. */
  employees: DisciplinaryEmployee[];
}

/** An action with what the viewer may do with it: they must look after everyone on it (the HR ladder). */
export type DisciplinaryActionWithCan = DisciplinaryAction & { can: { edit: boolean; delete: boolean } };

export interface DisciplinaryOptions {
  action_types: { id: number; name: string; action_type: string; block_login: boolean }[];
  employees: (DisciplinaryEmployee & {
    department_id: number | null; job_position_id: number | null; company_id: number | null; work_type_id: number | null;
    shift_id: number | null; employee_type_id: number | null; job_role_id: number | null; date_joining: string | null;
  })[];
}
