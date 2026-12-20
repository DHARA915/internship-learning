import { Avatar } from '@/components/ui/avatar';
import type { DataTableColumn } from '@/components/common/DataTable';
import { cn } from '@/lib/cn';
import { formatDate } from '@/utils/date';
import type { EmployeeListItem } from '../types/employee.types';

const nameWithBadge = (employeeListItem: EmployeeListItem) => `${employeeListItem.full_name}${employeeListItem.badge_id ? ` (${employeeListItem.badge_id})` : ''}`;

/** The Employees list's key in the Redux `lists` slice, its default sort and the columns shown until a person chooses others (their choice is saved per user). */
export const EMPLOYEE_LIST_KEY = 'employee.employees';
export const DEFAULT_EMPLOYEE_SORT = 'badge_id';
export const DEFAULT_EMPLOYEE_COLUMNS = ['email', 'phone', 'badge_id', 'job_position', 'department', 'shift', 'work_type',
  'employee_type', 'job_role', 'reporting_manager', 'company', 'date_joining'];

/** Pinned first column: avatar + "Name (Badge ID)"; archived employees are struck through. */
export const EMPLOYEE_PRIMARY_COLUMN: DataTableColumn<EmployeeListItem> = {
  key: 'employee', header: 'Employee', sortKey: 'full_name', width: 200, text: nameWithBadge,
  cell: (employeeListItem) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={employeeListItem.photo_url} alt={employeeListItem.full_name} />
      <span className={cn('truncate', !employeeListItem.is_active && 'line-through opacity-60')}>{nameWithBadge(employeeListItem)}</span>
    </span>
  ),
};

/** Optional columns (show / hide via the column chooser), in display order. */
export const EMPLOYEE_COLUMNS: DataTableColumn<EmployeeListItem>[] = [
  { key: 'email', header: 'Email', sortKey: 'email', width: 110 },
  { key: 'phone', header: 'Phone', sortKey: 'phone', width: 110 },
  { key: 'badge_id', header: 'Badge ID', sortKey: 'badge_id', width: 115 },
  { key: 'job_position', header: 'Job Position', sortKey: 'job_position', width: 150 },
  { key: 'department', header: 'Department', sortKey: 'department', width: 150 },
  { key: 'shift', header: 'Shift', sortKey: 'shift', width: 110 },
  { key: 'work_type', header: 'Work Type', sortKey: 'work_type', width: 115 },
  { key: 'employee_type', header: 'Employee Type', sortKey: 'employee_type', width: 130 },
  { key: 'job_role', header: 'Job Role', sortKey: 'job_role', width: 130 },
  { key: 'reporting_manager', header: 'Reporting Manager', sortKey: 'reporting_manager', width: 160 },
  { key: 'company', header: 'Company', sortKey: 'company', width: 130 },
  { key: 'date_joining', header: 'Date of Joining', sortKey: 'date_joining', width: 140, text: (employeeListItem) => formatDate(employeeListItem.date_joining) },
];
