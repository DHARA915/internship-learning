import type { DateLike } from '../common.types.js';

/** One row of the employee list (joined with work info + lookup names). */
export interface EmployeeListItem {
  id: number;
  badge_id: string | null;
  first_name: string;
  last_name: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  is_active: boolean;
  photo_url: string | null;
  job_position: string | null;
  department: string | null;
  shift: string | null;
  work_type: string | null;
  employee_type: string | null;
  job_role: string | null;
  reporting_manager: string | null;
  company: string | null;
  date_joining: DateLike | null;
}

/** What the viewer may do with one employee's record (permission, scope and the HR ladder). The screens offer only this and the server checks it again. */
export interface EmployeeCan {
  edit: boolean; archive: boolean; delete: boolean; add_document: boolean; delete_document: boolean; create_contract: boolean; edit_contract: boolean;
}

export interface EmployeeListQuery {
  page: number;
  per_page: number;
  sort: string;
  order: 'asc' | 'desc';
  search?: string;
  department_id?: number;
  job_position_id?: number;
  job_role_id?: number;
  work_type_id?: number;
  employee_type_id?: number;
  shift_id?: number;
  company_id?: number;
  reporting_manager_id?: number;
  tag_id?: number;
  gender?: string;
  is_active?: boolean;
  email?: string;
  joined_from?: string;
  joined_to?: string;
}

export interface Paged<T> { data: T[]; total: number; page: number; per_page: number }
