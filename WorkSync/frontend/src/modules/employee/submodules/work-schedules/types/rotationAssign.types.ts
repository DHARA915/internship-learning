/** Rotating Shift Assign (`shift`) or Rotating Work Type Assign (`work_type`). */
export type RotationKind = 'shift' | 'work_type';
export type BasedOn = 'after' | 'weekend' | 'monthly';
export type RotationAssignStatus = 'active' | 'inactive';
/** My = the signed-in employee's own (read only); Team = everyone else's, which they assign. */
export type RotationAssignView = 'mine' | 'team';
export type RotationSortKey = 'employee' | 'rotation' | 'start_date' | 'created';

export interface RotationPerson {
  id: number; name: string; badge_id: string | null; photo_url: string | null; is_active: boolean; department: string | null; job_position: string | null;
}
/** A step of a rotation: a shift or a work type. */
export interface RotationItem { id: number; name: string }

export interface RotationAssign {
  id: number;
  employee: RotationPerson;
  rotation: { id: number; name: string; steps: RotationItem[] };
  start_date: string;
  based_on: BasedOn;
  rotate_after_days: number | null;
  /** weekend: weekday name; monthly: '1'…'31' or 'last'. */
  rotate_every: string | null;
  /** "Rotate after 7 days" */
  rotate: string;
  is_active: boolean;
  archived_on: string | null;
  current_item: RotationItem | null;
  next_switch: string | null;
  next_item: RotationItem | null;
  created_at: string;
  /** What the signed-in user may do with this row (decided by the server). */
  can: { edit: boolean; archive: boolean; delete: boolean };
}

export interface RotationAssignListParams {
  status?: RotationAssignStatus;
  view?: RotationAssignView;
  search?: string;
  name_or_badge?: string;
  employee_id?: string;
  rotation_id?: string;
  current_item_id?: string;
  next_item_id?: string;
  based_on?: string;
  next_switch?: string;
  department_id?: string;
  job_position_id?: string;
  job_role_id?: string;
  shift_id?: string;
  work_type_id?: string;
  reporting_manager_id?: string;
  company_id?: string;
  sort?: RotationSortKey;
  order?: 'asc' | 'desc';
}

export interface RotationAssignInput {
  employee_ids?: number[];
  rotation_id: number;
  start_date: string;
  based_on: BasedOn;
  rotate_after_days: number | null;
  rotate_every: string | null;
}

export interface RotationOptions {
  employees: { id: number; name: string; badge_id: string | null; photo_url: string | null }[];
  rotations: { id: number; name: string; steps: RotationItem[] }[];
}
