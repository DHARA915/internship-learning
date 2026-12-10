import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { describeReset } from './leaveType.options';
import { formatDays } from '../../../shared/leave.format';
import type { LeaveType } from '../types/leaveType.types';

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** Leave Types: the name pinned, then what the type allows. */
export const LEAVE_TYPE_PRIMARY_COLUMN: DataTableColumn<LeaveType> = { key: 'name', header: 'Leave Type', width: 200 };

export const LEAVE_TYPE_COLUMNS: DataTableColumn<LeaveType>[] = [
  {
    key: 'payment', header: 'Payment', width: 100, text: (row) => (row.payment === 'paid' ? 'Paid' : 'Unpaid'),
    cell: (row) => <Badge tone={row.payment === 'paid' ? 'success' : 'neutral'}>{row.payment === 'paid' ? 'Paid' : 'Unpaid'}</Badge>,
  },
  { key: 'total_days', header: 'Days per Year', width: 120, text: (row) => (row.total_days > 0 ? formatDays(row.total_days) : 'No limit') },
  { key: 'max_days_per_request', header: 'Longest Request', width: 140, text: (row) => (row.max_days_per_request ? formatDays(row.max_days_per_request) : 'No limit') },
  { key: 'require_approval', header: 'Needs Approval', width: 130, text: (row) => yesNo(row.require_approval) },
  { key: 'require_attachment', header: 'Needs Attachment', width: 140, text: (row) => yesNo(row.require_attachment) },
  { key: 'exclude_company_leaves', header: 'Skips Weekly Offs', width: 140, text: (row) => yesNo(row.exclude_company_leaves) },
  { key: 'exclude_holidays', header: 'Skips Holidays', width: 130, text: (row) => yesNo(row.exclude_holidays) },
  { key: 'reset_period', header: 'Balance Resets', width: 190, text: describeReset },
  {
    key: 'carryforward', header: 'Carry Forward', width: 150,
    text: (row) => (row.carryforward === 'none' ? 'No' : `Up to ${formatDays(row.carryforward_max ?? 0)}${row.carryforward === 'carry_expire' ? `, expire after ${row.carryforward_expire_months} months` : ''}`),
  },
  {
    key: 'is_active', header: 'Status', width: 100, text: (row) => (row.is_active ? 'Active' : 'Archived'),
    cell: (row) => <Badge tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? 'Active' : 'Archived'}</Badge>,
  },
];

/** "Filter Leave Types": paid or unpaid, active or archived. */
export const LEAVE_TYPE_FILTER_SECTIONS: FilterSection[] = [{
  fields: [
    { key: 'payment', label: 'Payment', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'paid', label: 'Paid' }, { value: 'unpaid', label: 'Unpaid' }] },
    { key: 'is_active', label: 'Status', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'true', label: 'Active' }, { value: 'false', label: 'Archived' }] },
  ],
}];
