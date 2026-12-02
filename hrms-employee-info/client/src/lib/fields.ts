import type { EmployeeFields, EmployeeRow, FilterType, LookupSource, TabularKey } from './types';

// Field definitions for the Employee Information form, record view, list columns and filters.

export type FieldType = 'text' | 'email' | 'textarea' | 'date' | 'datetime' | 'picklist' | 'lookup' | 'computed';

export interface FieldDef {
  key: keyof EmployeeFields | 'current_experience' | 'age';
  label: string;
  type?: FieldType;
  required?: boolean;
  placeholder?: string;
  source?: LookupSource;
  display?: keyof EmployeeRow;
}

export const FORM_SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'Basic Information',
    fields: [
      { key: 'employee_id', label: 'Employee ID', required: true },
      { key: 'first_name', label: 'First Name', required: true },
      { key: 'last_name', label: 'Last Name', required: true },
      { key: 'nick_name', label: 'Nick Name' },
      { key: 'email', label: 'Email address', type: 'email', required: true },
    ],
  },
  {
    title: 'Work Information',
    fields: [
      { key: 'department_id', label: 'Department', type: 'lookup', source: 'departments', display: 'department_name' },
      { key: 'location_id', label: 'Location', type: 'lookup', source: 'locations', display: 'location_name' },
      { key: 'designation_id', label: 'Designation', type: 'lookup', source: 'designations', display: 'designation_name' },
      { key: 'role', label: 'Role', type: 'picklist' },
      { key: 'employment_type', label: 'Employment Type', type: 'picklist' },
      { key: 'employee_status', label: 'Employee Status', type: 'picklist' },
      { key: 'source_of_hire', label: 'Source of Hire', type: 'picklist' },
      { key: 'date_of_joining', label: 'Date of Joining', type: 'date' },
      { key: 'current_experience', label: 'Current Experience', type: 'computed' },
    ],
  },
  {
    title: 'Hierarchy Information',
    fields: [
      { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'lookup', source: 'employees', display: 'reporting_manager_name' },
    ],
  },
  {
    title: 'Personal Details',
    fields: [
      { key: 'date_of_birth', label: 'Date of Birth', type: 'date' },
      { key: 'age', label: 'Age', type: 'computed' },
      { key: 'gender', label: 'Gender', type: 'picklist' },
      { key: 'marital_status', label: 'Marital Status', type: 'picklist' },
      { key: 'about_me', label: 'About Me', type: 'textarea' },
      { key: 'expertise', label: 'Ask me about/Expertise', type: 'textarea' },
    ],
  },
  {
    title: 'Identity Information',
    fields: [
      { key: 'uan', label: 'UAN', placeholder: '12 digits' },
      { key: 'pan', label: 'PAN', placeholder: 'ABCDE1234F' },
      { key: 'aadhaar', label: 'Aadhaar', placeholder: '12 digits' },
    ],
  },
  {
    title: 'Contact Details',
    fields: [
      { key: 'work_phone', label: 'Work Phone Number' },
      { key: 'extension', label: 'Extension' },
      { key: 'seating_location', label: 'Seating Location' },
      { key: 'tags', label: 'Tags' },
      { key: 'personal_mobile', label: 'Personal Mobile Number' },
      { key: 'personal_email', label: 'Personal Email Address', type: 'email' },
      { key: 'present_address', label: 'Present Address', type: 'textarea' },
      { key: 'permanent_address', label: 'Permanent Address', type: 'textarea' },
    ],
  },
  {
    title: 'Separation Information',
    fields: [{ key: 'date_of_exit', label: 'Date of Exit', type: 'date' }],
  },
];

export const SYSTEM_FIELDS: { key: keyof EmployeeRow; label: string; type?: FieldType }[] = [
  { key: 'added_by', label: 'Added By' },
  { key: 'added_time', label: 'Added Time', type: 'datetime' },
  { key: 'modified_by', label: 'Modified By' },
  { key: 'modified_time', label: 'Modified Time', type: 'datetime' },
];

export interface TabularColumn { key: string; label: string; type?: 'date' | 'textarea' | 'checkbox' | 'picklist' }
export interface TabularSectionDef { key: TabularKey; title: string; columns: TabularColumn[] }

export const TABULAR_SECTIONS: TabularSectionDef[] = [
  {
    key: 'work_experience',
    title: 'Work experience',
    columns: [
      { key: 'company_name', label: 'Company Name' },
      { key: 'job_title', label: 'Job Title' },
      { key: 'from_date', label: 'From Date', type: 'date' },
      { key: 'to_date', label: 'To Date', type: 'date' },
      { key: 'job_description', label: 'Job Description', type: 'textarea' },
      { key: 'relevant', label: 'Relevant', type: 'checkbox' },
    ],
  },
  {
    key: 'education',
    title: 'Education Details',
    columns: [
      { key: 'institute_name', label: 'Institute Name' },
      { key: 'degree', label: 'Degree/Diploma' },
      { key: 'specialization', label: 'Specialization' },
      { key: 'date_of_completion', label: 'Date of Completion', type: 'date' },
    ],
  },
  {
    key: 'dependents',
    title: 'Dependent Details',
    columns: [
      { key: 'name', label: 'Name' },
      { key: 'relationship', label: 'Relationship', type: 'picklist' },
      { key: 'date_of_birth', label: 'Date of Birth', type: 'date' },
    ],
  },
];

export interface ListColumn {
  key: keyof EmployeeRow | 'photo'; label: string; sort?: string; default?: boolean; locked?: boolean;
  type?: 'date' | 'datetime' | 'status' | 'photo';
  /** minimum column width in px */
  width?: number;
}

// List view columns, in display order. `sort` is the server sort key; `default` = in the default "Employee View".
export const LIST_COLUMNS: ListColumn[] = [
  { key: 'employee_id', label: 'Employee ID', sort: 'employee_id', default: true, locked: true, width: 150 },
  { key: 'first_name', label: 'First Name', sort: 'first_name', default: true, width: 150 },
  { key: 'last_name', label: 'Last Name', sort: 'last_name', default: true, width: 150 },
  { key: 'nick_name', label: 'Nick name', sort: 'nick_name', default: true, width: 110 },
  { key: 'email', label: 'Email address', sort: 'email', default: true, width: 230 },
  { key: 'photo', label: 'Photo', type: 'photo', default: true, width: 100 },
  { key: 'department_name', label: 'Department', sort: 'department_name', default: true, width: 120 },
  { key: 'designation_name', label: 'Designation', sort: 'designation_name', default: true, width: 125 },
  { key: 'role', label: 'Role', sort: 'role', default: true, width: 120 },
  { key: 'employment_type', label: 'Employment Type', sort: 'employment_type', default: true, width: 160 },
  { key: 'employee_status', label: 'Employee Status', sort: 'employee_status', default: true, type: 'status', width: 150 },
  { key: 'source_of_hire', label: 'Source of Hire', sort: 'source_of_hire', width: 140 },
  { key: 'date_of_joining', label: 'Date of Joining', sort: 'date_of_joining', default: true, type: 'date', width: 150 },
  { key: 'reporting_manager_name', label: 'Reporting Manager', sort: 'reporting_manager_name', default: true, width: 170 },
  { key: 'location_name', label: 'Location', sort: 'location_name', width: 120 },
  { key: 'date_of_birth', label: 'Date of Birth', sort: 'date_of_birth', type: 'date', width: 140 },
  { key: 'gender', label: 'Gender', sort: 'gender', width: 110 },
  { key: 'marital_status', label: 'Marital Status', sort: 'marital_status', width: 140 },
  { key: 'work_phone', label: 'Work Phone Number', sort: 'work_phone', width: 170 },
  { key: 'personal_mobile', label: 'Personal Mobile Number', sort: 'personal_mobile', width: 200 },
  { key: 'date_of_exit', label: 'Date of Exit', sort: 'date_of_exit', type: 'date', width: 130 },
  { key: 'added_by', label: 'Added By', sort: 'added_by', width: 120 },
  { key: 'added_time', label: 'Added Time', sort: 'added_time', type: 'datetime', width: 190 },
  { key: 'modified_by', label: 'Modified By', sort: 'modified_by', width: 130 },
  { key: 'modified_time', label: 'Modified Time', sort: 'modified_time', type: 'datetime', width: 190 },
];

/** Column layouts offered in the "Employee View ▾" dropdown. */
export const COLUMN_VIEWS = [
  { id: 'employee', label: 'Employee View', columns: LIST_COLUMNS.filter((c) => c.default).map((c) => c.key as string) },
  { id: 'all_fields', label: 'All Fields View', columns: LIST_COLUMNS.map((c) => c.key as string) },
];

export interface FilterFieldDef { field: string; label: string; type: FilterType; source?: LookupSource }

// Fields available in the filter panel; `type` matches the server filter types.
export const FILTER_FIELDS: FilterFieldDef[] = [
  { field: 'employee_id', label: 'Employee ID', type: 'text' },
  { field: 'first_name', label: 'First Name', type: 'text' },
  { field: 'last_name', label: 'Last Name', type: 'text' },
  { field: 'nick_name', label: 'Nick Name', type: 'text' },
  { field: 'email', label: 'Email address', type: 'text' },
  { field: 'department_id', label: 'Department', type: 'lookup', source: 'departments' },
  { field: 'designation_id', label: 'Designation', type: 'lookup', source: 'designations' },
  { field: 'location_id', label: 'Location', type: 'lookup', source: 'locations' },
  { field: 'reporting_manager_id', label: 'Reporting Manager', type: 'lookup', source: 'employees' },
  { field: 'role', label: 'Role', type: 'picklist' },
  { field: 'employment_type', label: 'Employment Type', type: 'picklist' },
  { field: 'employee_status', label: 'Employee Status', type: 'picklist' },
  { field: 'source_of_hire', label: 'Source of Hire', type: 'picklist' },
  { field: 'gender', label: 'Gender', type: 'picklist' },
  { field: 'marital_status', label: 'Marital Status', type: 'picklist' },
  { field: 'date_of_joining', label: 'Date of Joining', type: 'date' },
  { field: 'date_of_birth', label: 'Date of Birth', type: 'date' },
  { field: 'date_of_exit', label: 'Date of Exit', type: 'date' },
  { field: 'work_phone', label: 'Work Phone Number', type: 'text' },
  { field: 'personal_mobile', label: 'Personal Mobile Number', type: 'text' },
  { field: 'personal_email', label: 'Personal Email Address', type: 'text' },
  { field: 'seating_location', label: 'Seating Location', type: 'text' },
  { field: 'tags', label: 'Tags', type: 'text' },
  { field: 'added_by', label: 'Added By', type: 'text' },
  { field: 'added_time', label: 'Added Time', type: 'date' },
  { field: 'modified_by', label: 'Modified By', type: 'text' },
  { field: 'modified_time', label: 'Modified Time', type: 'date' },
];

export const OPERATOR_LABELS: Record<string, string> = {
  is: 'is', isnt: "isn't", contains: 'contains', not_contains: "doesn't contain",
  starts_with: 'starts with', ends_with: 'ends with', is_empty: 'is empty', is_not_empty: 'is not empty',
  on: 'on', before: 'before', after: 'after', between: 'between', today: 'today',
  this_week: 'this week', this_month: 'this month', this_year: 'this year',
};

export const NO_VALUE_OPS = ['is_empty', 'is_not_empty', 'today', 'this_week', 'this_month', 'this_year'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2024-05-01 -> 01-May-2024 */
export function formatDate(v: unknown): string {
  if (!v) return '';
  const [y, m, d] = String(v).slice(0, 10).split('-');
  return `${d}-${MONTHS[Number(m) - 1]}-${y}`;
}

/** ISO timestamp -> 01-May-2024 09:30 AM (local time) */
export function formatDateTime(v: unknown): string {
  if (!v) return '';
  const dt = new Date(String(v));
  const pad = (n: number) => String(n).padStart(2, '0');
  const h24 = dt.getHours();
  const h = h24 % 12 || 12;
  return `${pad(dt.getDate())}-${MONTHS[dt.getMonth()]}-${dt.getFullYear()} ${pad(h)}:${pad(dt.getMinutes())} ${h24 >= 12 ? 'PM' : 'AM'}`;
}

export function formatCell(col: Pick<ListColumn, 'type'>, value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (col.type === 'date') return formatDate(value);
  if (col.type === 'datetime') return formatDateTime(value);
  return String(value);
}
