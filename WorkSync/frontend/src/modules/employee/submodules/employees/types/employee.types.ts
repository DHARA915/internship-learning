import type { Paged } from '@/types/api.types';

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
  date_joining: string | null;
}
/** What the viewer may do with one employee's record, decided by the server: the permission, its scope and the HR ladder (nobody their own, the HR Manager's only the Super Admin). */
export interface EmployeeCan {
  edit: boolean; archive: boolean; delete: boolean; add_document: boolean; delete_document: boolean; create_contract: boolean; edit_contract: boolean;
}
/** A row of the Employees list. */
export type EmployeeListRow = EmployeeListItem & { can: EmployeeCan };
export type EmployeePage = Paged<EmployeeListRow>;

/** Photo change chosen in the form: upload a new file, remove the current one, or keep it. */
export type PhotoChange = { file: File } | { remove: true } | null;

/** Filters sent to GET /employees (all optional). */
export interface EmployeeFilters {
  department_id?: string;
  job_position_id?: string;
  job_role_id?: string;
  work_type_id?: string;
  employee_type_id?: string;
  shift_id?: string;
  company_id?: string;
  reporting_manager_id?: string;
  tag_id?: string;
  gender?: string;
  is_active?: 'true' | 'false';
  email?: string;
  joined_from?: string;
  joined_to?: string;
}

export type EmployeeSortKey = 'full_name' | 'email' | 'phone' | 'badge_id' | 'job_position' | 'department' | 'shift' | 'work_type'
  | 'employee_type' | 'job_role' | 'reporting_manager' | 'company' | 'date_joining';

export interface EmployeeListParams extends EmployeeFilters {
  page: number;
  per_page: number;
  sort: EmployeeSortKey;
  order: 'asc' | 'desc';
  search?: string;
}

export interface Named { id: number; name: string }
/** Dropdown lists that support "Create New …" (matches POST /api/lookups/:type). */
export type LookupType = 'departments' | 'job-positions' | 'job-roles' | 'work-types' | 'employee-types' | 'shifts' | 'companies' | 'employee-tags';

export interface EmployeeLookups {
  companies: Named[];
  departments: Named[];
  workTypes: Named[];
  employeeTypes: Named[];
  shifts: Named[];
  /** Employee tags with their colour (Configuration → Employee Tags). */
  tags: (Named & { color: string | null })[];
  jobPositions: (Named & { department_id: number | null })[];
  jobRoles: (Named & { job_position_id: number | null })[];
  /** With their department: the Reporting Manager list follows the chosen department. */
  managers: (Named & { department_id: number | null })[];
}

/** Employee filter dropdowns: only the people (and their managers) the user's scope for one permission reaches. */
export type PersonOption = Named & { department_id: number | null };
/** An employee in a filter's scope with the work info that decides which filter options apply to them. */
export type ScopedEmployee = PersonOption & Partial<{
  shift_id: number | null; company_id: number | null; job_position_id: number | null; job_role_id: number | null; work_type_id: number | null; employee_type_id: number | null;
  /** For the employee picker: the plain name (`name` carries the badge), badge, photo and joining date. */
  full_name: string; badge_id: string | null; photo_url: string | null; date_joining: string | null;
}>;
export interface ScopedPeople { employees: ScopedEmployee[]; managers: PersonOption[] }
/** Lookups for a filter drawer: the usual lists, with `employees` and `managers` limited to the user's scope. */
export type ScopedLookups = EmployeeLookups & { employees: ScopedEmployee[] };

type Nullable<T> = { [K in keyof T]: T[K] | null };

export interface EmployeeDetail {
  employee: Nullable<{
    badge_id: string; last_name: string; email: string; phone: string; gender: string; address: string; country: string; state: string;
    city: string; zip: string; dob: string; qualification: string; experience: number; marital_status: string; children: number;
    emergency_contact: string; emergency_contact_name: string; emergency_contact_relation: string;
  }> & { id: number; first_name: string; is_active: boolean; photo_url: string | null };
  work: Nullable<{
    department_id: number; job_position_id: number; job_role_id: number; work_type_id: number; employee_type_id: number; shift_id: number;
    company_id: number; reporting_manager_id: number; location: string; email: string; mobile: string; date_joining: string;
  }> | null;
  bank: Nullable<{
    bank_name: string; account_number: string; branch: string; bank_code_1: string; bank_code_2: string; address: string;
    country: string; state: string; city: string;
  }> | null;
  tag_ids: number[];
  summary: EmployeeListItem;
  /** What the viewer may do with each field group on this record; hidden groups come back empty. */
  field_access: Record<'personal' | 'sensitive', 'hidden' | 'view' | 'edit'>;
  restricted: ('personal' | 'sensitive')[];
  can: EmployeeCan;
}

/** Row actions shared by the table and card views. */
/** Row actions; an action the user isn't allowed to do is left undefined (and hidden). */
export interface EmployeeRowHandlers {
  onOpen: (employeeListItem: EmployeeListItem) => void;
  onEdit?: (employeeListItem: EmployeeListItem) => void;
  onExport?: (employeeListItem: EmployeeListItem) => void;
  onToggleActive?: (employeeListItem: EmployeeListItem) => void;
  onDelete?: (employeeListItem: EmployeeListItem) => void;
}
