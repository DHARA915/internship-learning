import { Avatar } from '@/components/ui/avatar';
import type { DataTableColumn } from '@/components/common/DataTable';
import { cn } from '@/lib/cn';
import { formatDate } from '@/utils/date';
import type { EmployeeListItem } from '../types/employee.types';

const nameWithBadge = (r: EmployeeListItem) => `${r.full_name}${r.badge_id ? ` (${r.badge_id})` : ''}`;

/** Pinned first column: avatar + "Name (Badge ID)"; archived employees are struck through. */
export const EMPLOYEE_PRIMARY_COLUMN: DataTableColumn<EmployeeListItem> = {
  key: 'employee', header: 'Employee', sortKey: 'full_name', width: 200, text: nameWithBadge,
  cell: (r) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={r.photo_url} alt={r.full_name} />
      <span className={cn('truncate', !r.is_active && 'line-through opacity-60')}>{nameWithBadge(r)}</span>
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
  { key: 'date_joining', header: 'Date of Joining', sortKey: 'date_joining', width: 140, text: (r) => formatDate(r.date_joining) },
];
