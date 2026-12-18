import { CalendarDays } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { employeeLabel } from '@/components/common/EmployeesField';
import { formatDate } from '@/utils/date';
import { formatMoney } from '../../../shared/payroll.format';
import { dayCount, finishedMonths, hoursShort, monthLabel } from '../utils/payslipMonth';
import type { Payslip } from '../types/payslip.types';
import { PAYSLIP_STATUS } from './payslip.status';

const personLabel = (row: Payslip) => employeeLabel({ name: row.employee_name, badge_id: row.badge_id });
const money = (amount: number) => <span className="tabular-nums">{formatMoney(amount)}</span>;

/** Pinned first column: avatar + "Name (Badge ID)". */
export const PAYSLIP_PRIMARY_COLUMN: DataTableColumn<Payslip> = {
  key: 'employee', header: 'Employee', sortKey: 'employee', width: 220, text: personLabel,
  cell: (row) => (
    <span className="flex items-center gap-2">
      <Avatar size="xs" src={row.employee_photo_url} alt={row.employee_name} />
      <span className="truncate">{personLabel(row)}</span>
    </span>
  ),
};

export const PAYSLIP_COLUMNS: DataTableColumn<Payslip>[] = [
  { key: 'month', header: 'Month', sortKey: 'period_start', width: 140, text: (row) => monthLabel(row.period_start) },
  { key: 'period', header: 'Period', width: 190, text: (row) => `${formatDate(row.period_start)} to ${formatDate(row.period_end)}` },
  { key: 'department', header: 'Department', width: 150, text: (row) => row.department },
  { key: 'gross', header: 'Gross Pay', sortKey: 'gross', width: 120, text: (row) => formatMoney(row.gross), cell: (row) => money(row.gross) },
  { key: 'lost', header: 'Lost', width: 100, text: (row) => (row.wage_type === 'hourly' ? hoursShort(row.lost_minutes) : `${dayCount(row.loss_of_pay_days)} ${row.loss_of_pay_days === 1 ? 'day' : 'days'}`) },
  { key: 'loss_of_pay', header: 'Loss of Pay', width: 120, text: (row) => formatMoney(row.loss_of_pay_amount), cell: (row) => money(row.loss_of_pay_amount) },
  { key: 'wage_type', header: 'Wage Type', width: 110, text: (row) => (row.wage_type === 'hourly' ? 'Hourly' : 'Monthly') },
  { key: 'deductions', header: 'Deductions', width: 120, text: (row) => formatMoney(row.deductions), cell: (row) => money(row.deductions) },
  { key: 'net', header: 'Net Pay', sortKey: 'net', width: 120, text: (row) => formatMoney(row.net), cell: (row) => <strong className="tabular-nums">{formatMoney(row.net)}</strong> },
  { key: 'status', header: 'Status', sortKey: 'status', width: 120, text: (row) => PAYSLIP_STATUS[row.status].label, cell: (row) => <Badge tone={PAYSLIP_STATUS[row.status].tone} size="xs">{PAYSLIP_STATUS[row.status].label}</Badge> },
  { key: 'paid_on', header: 'Paid On', width: 130, text: (row) => (row.paid_on ? formatDate(row.paid_on) : null) },
];

/** "Filter Payslips": the month (the status is the chips above the grid, the employee the search) and, for HR, one employee. */
export const payslipFilterSections = (employees: { id: number; name: string }[] = []): FilterSection[] => [{
  title: 'Payslip', icon: <CalendarDays className="size-4" />, defaultOpen: true,
  fields: [
    { key: 'month', label: 'Month', type: 'select', options: finishedMonths(24).map((month) => ({ value: month.value, label: month.label })) },
    ...(employees.length > 1 ? [{ key: 'employee_id', label: 'Employee', type: 'select' as const, options: employees.map((person) => ({ value: String(person.id), label: person.name })) }] : []),
  ],
}];
