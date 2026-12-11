import { CalendarDays } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Avatar } from '@/components/ui/avatar';
import { employeeLabel } from '@/components/common/EmployeesField';
import { MY_REQUEST_COLUMNS } from '../../my-leave-requests/constants/myRequest.columns';
import type { LeaveType } from '../../leave-types/types/leaveType.types';
import type { LeaveApproval } from '../types/leaveApproval.types';

const personLabel = (row: LeaveApproval) => employeeLabel({ name: row.employee.name, badge_id: row.employee.badge_id });

/** Pinned first column: avatar + "Name (Badge ID)". */
export const APPROVAL_PRIMARY_COLUMN: DataTableColumn<LeaveApproval> = {
  key: 'employee', header: 'Employee', width: 220, text: personLabel,
  cell: (row) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} />
      <span className="truncate">{personLabel(row)}</span>
    </span>
  ),
};

/** The leave type, then the same columns as My Leave Requests (dates, days, status ...), so a request reads the same in both lists. */
export const APPROVAL_COLUMNS: DataTableColumn<LeaveApproval>[] = [
  { key: 'leave_type', header: 'Leave Type', width: 160, text: (row) => row.leave_type.name },
  ...MY_REQUEST_COLUMNS,
];

/** "Filter Leave Requests": the leave type and the dates the leave touches (the status is the chips above the grid, the employee the search). */
export const approvalFilterSections = (leaveTypes: LeaveType[] | undefined, employees: { id: number; name: string }[] = []): FilterSection[] => [{
  title: 'Leave', icon: <CalendarDays className="size-4" />, defaultOpen: true,
  fields: [
    ...(employees.length > 0 ? [{ key: 'employee_id', label: 'Employee', type: 'select' as const, options: employees.map((person) => ({ value: String(person.id), label: person.name })) }] : []),
    { key: 'leave_type_id', label: 'Leave Type', type: 'select', options: (leaveTypes ?? []).map((leaveType) => ({ value: String(leaveType.id), label: leaveType.name })) },
    { key: 'date_from', label: 'Dates', type: 'dateRange', toKey: 'date_to' },
  ],
}];
