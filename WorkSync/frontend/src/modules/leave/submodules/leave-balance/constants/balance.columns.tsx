import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { QuickFilter } from '@/components/common/QuickFilters';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { employeeLabel } from '@/components/common/EmployeesField';
import { formatDays } from '../../../shared/leave.format';
import type { LeaveBalance } from '../types/leaveBalance.types';
import type { LeaveType } from '../../leave-types/types/leaveType.types';

const personLabel = (row: LeaveBalance) => employeeLabel({ name: row.employee.name, badge_id: row.employee.badge_id });

/** Pinned first column of the team lists: avatar + "Name (Badge ID)". */
export const BALANCE_EMPLOYEE_COLUMN: DataTableColumn<LeaveBalance> = {
  key: 'employee', header: 'Employee', width: 220, text: personLabel,
  cell: (row) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} />
      <span className="truncate">{personLabel(row)}</span>
    </span>
  ),
};

/** The leave type (with Paid / Unpaid); the first column when the list is only my own. */
export const BALANCE_TYPE_COLUMN: DataTableColumn<LeaveBalance> = { key: 'leave_type', header: 'Leave Type', width: 170, text: (row) => row.leave_type.name };

/** What an employee can still take: the figure the pages care about most, so it is bold. */
export const BALANCE_COLUMNS: DataTableColumn<LeaveBalance>[] = [
  { key: 'payment', header: 'Payment', width: 100, text: (row) => (row.leave_type.payment === 'paid' ? 'Paid' : 'Unpaid'), cell: (row) => <Badge tone={row.leave_type.payment === 'paid' ? 'success' : 'neutral'}>{row.leave_type.payment === 'paid' ? 'Paid' : 'Unpaid'}</Badge> },
  { key: 'available_days', header: 'Available', width: 110, text: (row) => formatDays(row.available_days), cell: (row) => <span className="font-semibold text-foreground">{formatDays(row.available_days)}</span> },
  { key: 'carryforward_days', header: 'Carry Forward', width: 130, text: (row) => formatDays(row.carryforward_days) },
  { key: 'carryforward_expires_on', header: 'Carry Forward Expires', width: 170, text: (row) => (row.carryforward_expires_on && row.carryforward_days > 0 ? formatDate(row.carryforward_expires_on) : null) },
  { key: 'total_days', header: 'Total', width: 100, text: (row) => formatDays(row.total_days) },
  { key: 'used_days', header: 'Taken', width: 100, text: (row) => formatDays(row.used_days) },
  { key: 'assigned_date', header: 'Assigned Date', width: 130, text: (row) => formatDate(row.assigned_date) },
];

/** "Filter": the person (team lists) and the leave type. */
export function balanceFilterSections(leaveTypes: LeaveType[] | undefined, withEmployee: boolean): FilterSection[] {
  return [{
    fields: [
      ...(withEmployee ? [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text' as const, placeholder: 'Name or Badge ID' }] : []),
      { key: 'leave_type_id', label: 'Leave Type', type: 'select' as const, options: (leaveTypes ?? []).map((leaveType) => ({ value: String(leaveType.id), label: leaveType.name })) },
    ],
  }];
}

/** One chip per leave type that has balances (a yearly limit) and is not archived: a new type HR adds appears here by itself. */
export const leaveTypeQuickFilters = (leaveTypes: LeaveType[] | undefined): QuickFilter[] => (leaveTypes ?? [])
  .filter((leaveType) => leaveType.is_active && leaveType.total_days > 0)
  .map((leaveType) => ({ key: 'leave_type_id', value: String(leaveType.id), label: leaveType.name, dot: 'bg-muted-foreground' }));
