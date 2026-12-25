import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { DataTableColumn } from '@/components/common/DataTable';
import { employeeLabel } from '@/components/common/EmployeesField';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import { CLAIM_STATUS } from './claim.status';
import type { ExpenseClaim } from '../types/expenseClaim.types';

export const claimAmount = (claim: ExpenseClaim) => `${claim.currency} ${Number(claim.total_amount).toFixed(2)}`;

const COMMON: DataTableColumn<ExpenseClaim>[] = [
  { key: 'title', header: 'Title', width: 220, text: (row) => row.title },
  { key: 'total', header: 'Total', width: 130, text: claimAmount },
  { key: 'items', header: 'Items', width: 80, text: (row) => String(row.items.length) },
  { key: 'submitted_at', header: 'Submitted On', width: 130, text: (row) => formatDate(row.submitted_at) },
  {
    key: 'status', header: 'Status', width: 120, text: (row) => CLAIM_STATUS[row.status].label,
    cell: (row) => <Badge tone={STATE_TONE[CLAIM_STATUS[row.status].state]}>{CLAIM_STATUS[row.status].label}</Badge>,
  },
  { key: 'decided_by_name', header: 'Decided By', width: 150, text: (row) => row.decided_by_name },
  { key: 'paid_at', header: 'Paid On', width: 120, text: (row) => (row.paid_at ? formatDate(row.paid_at) : null) },
];

/** My Claims: the claim number leads. */
export const MY_CLAIM_PRIMARY_COLUMN: DataTableColumn<ExpenseClaim> = { key: 'claim_no', header: 'Claim No', width: 130, text: (row) => row.claim_no };
export const MY_CLAIM_COLUMNS = COMMON;

/** Approvals: the employee leads, then the claim number. */
const employeeText = (row: ExpenseClaim) => employeeLabel({ name: row.employee.name, badge_id: row.employee.badge_id });
export const APPROVAL_PRIMARY_COLUMN: DataTableColumn<ExpenseClaim> = {
  key: 'employee', header: 'Employee', width: 220, text: employeeText,
  cell: (row) => <span className="flex items-center gap-2"><Avatar size="xs" src={row.employee.photo_url} alt={row.employee.name} /><span className="truncate">{employeeText(row)}</span></span>,
};
export const APPROVAL_COLUMNS: DataTableColumn<ExpenseClaim>[] = [{ key: 'claim_no', header: 'Claim No', width: 130, text: (row) => row.claim_no }, ...COMMON];