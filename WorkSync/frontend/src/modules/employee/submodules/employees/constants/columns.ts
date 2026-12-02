import type { EmployeeListItem, EmployeeSortKey } from '../types/employee.types';

export interface EmployeeColumn { key: keyof EmployeeListItem; label: string; sort?: EmployeeSortKey; width: number; date?: boolean }

/** Optional list columns (the Employee column is always shown, pinned left). */
export const EMPLOYEE_COLUMNS: EmployeeColumn[] = [
  { key: 'email', label: 'Email', sort: 'email', width: 110 },
  { key: 'phone', label: 'Phone', sort: 'phone', width: 110 },
  { key: 'badge_id', label: 'Badge ID', sort: 'badge_id', width: 115 },
  { key: 'job_position', label: 'Job Position', sort: 'job_position', width: 150 },
  { key: 'department', label: 'Department', sort: 'department', width: 150 },
  { key: 'shift', label: 'Shift', sort: 'shift', width: 110 },
  { key: 'work_type', label: 'Work Type', sort: 'work_type', width: 115 },
  { key: 'employee_type', label: 'Employee Type', sort: 'employee_type', width: 130 },
  { key: 'job_role', label: 'Job Role', sort: 'job_role', width: 130 },
  { key: 'reporting_manager', label: 'Reporting Manager', sort: 'reporting_manager', width: 160 },
  { key: 'company', label: 'Company', sort: 'company', width: 130 },
  { key: 'date_joining', label: 'Date of Joining', sort: 'date_joining', width: 140, date: true },
];
