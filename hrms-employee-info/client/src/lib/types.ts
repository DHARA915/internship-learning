export type ID = number;

export interface Lookup { id: ID; name: string }

export interface MasterRecord extends Lookup {
  mail_alias: string | null;
  parent_id?: ID | null;
  parent_name?: string | null;
  employee_count: number;
  added_by: string; added_time: string; modified_by: string; modified_time: string;
}

export interface WorkExperience {
  id?: ID; company_name: string; job_title: string; from_date: string; to_date: string;
  job_description: string; relevant: boolean;
}
export interface Education {
  id?: ID; institute_name: string; degree: string; specialization: string; date_of_completion: string;
}
export interface Dependent { id?: ID; name: string; relationship: string; date_of_birth: string }

export interface TabularRows {
  work_experience: WorkExperience[];
  education: Education[];
  dependents: Dependent[];
}
export type TabularKey = keyof TabularRows;

/** Editable employee fields (as stored in the `employees` table). */
export interface EmployeeFields {
  employee_id: string; first_name: string; last_name: string; nick_name: string | null; email: string;
  department_id: ID | null; location_id: ID | null; designation_id: ID | null;
  role: string | null; employment_type: string | null; employee_status: string; source_of_hire: string | null;
  date_of_joining: string | null; reporting_manager_id: ID | null;
  date_of_birth: string | null; gender: string | null; marital_status: string | null;
  about_me: string | null; expertise: string | null;
  uan: string | null; pan: string | null; aadhaar: string | null;
  work_phone: string | null; extension: string | null; seating_location: string | null; tags: string | null;
  personal_mobile: string | null; personal_email: string | null;
  present_address: string | null; permanent_address: string | null; date_of_exit: string | null;
}

/** A row returned by GET /api/employees (list). */
export interface EmployeeRow extends EmployeeFields {
  id: ID;
  department_name: string | null; designation_name: string | null; location_name: string | null;
  reporting_manager_name: string | null; reporting_manager_emp_id: string | null;
  age: number | null; current_experience: string | null;
  added_by: string; added_time: string; modified_by: string; modified_time: string;
}

/** GET /api/employees/:id */
export interface EmployeeDetail extends EmployeeRow, TabularRows {
  reportees: { id: ID; employee_id: string; name: string }[];
  prev_id: ID | null; next_id: ID | null;
}

export interface Paged<T> { data: T[]; total: number; page: number; per_page: number }

export type FilterType = 'text' | 'picklist' | 'lookup' | 'date';
export type FilterValue = string | string[] | number[];
export interface FilterCriterion { field: string; op: string; value?: FilterValue }

export interface Meta {
  picklists: Record<string, string[]>;
  operators: Partial<Record<FilterType, string[]>>;
}

export type LookupSource = 'departments' | 'designations' | 'locations' | 'employees';
export type Lookups = Record<LookupSource, Lookup[]>;
