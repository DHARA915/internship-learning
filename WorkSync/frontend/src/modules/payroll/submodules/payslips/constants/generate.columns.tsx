import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { employeeLabel } from '@/components/common/EmployeesField';
import { STATE_TONE, type StateName } from '@/components/common/stateColors';
import { formatMoney } from '../../../shared/payroll.format';
import { dayCount, hoursLabel } from '../utils/payslipMonth';
import type { GenerateOutcome, GeneratePreviewRow } from '../types/payslip.types';

type Row = GeneratePreviewRow & { id: number };

/** What each result of the preview means, and the one colour it always has: new = green, made again = amber, skipped = red. */
export const OUTCOME: Record<GenerateOutcome, { label: string; state: StateName }> = {
  create: { label: 'Will create', state: 'confirmed' }, refresh: { label: 'Will make again', state: 'pending' }, skip: { label: 'Skipped', state: 'rejected' },
};
/** The month of the employee, over the days inside their contract: present + absent + paid leave + unpaid leave = working days. */
const DAY_HEADER = { present: 'Present', absent: 'Absent', paid_leave: 'Paid Leave', unpaid_leave: 'Unpaid Leave', week_off: 'Week Off', holiday: 'Holiday', working: 'Working Days', paid: 'Paid Days' } as const;
const personLabel = (row: Row) => employeeLabel({ name: row.employee_name, badge_id: row.badge_id });

export const GENERATE_PRIMARY_COLUMN: DataTableColumn<Row> = {
  key: 'employee', header: 'Employee', width: 220, text: personLabel,
  cell: (row) => <span className="flex items-center gap-2"><Avatar size="xs" alt={row.employee_name} /><span className="truncate">{personLabel(row)}</span></span>,
};

export const GENERATE_COLUMNS: DataTableColumn<Row>[] = [
  { key: 'outcome', header: 'Result', width: 140, text: (row) => OUTCOME[row.outcome].label, cell: (row) => <Badge tone={STATE_TONE[OUTCOME[row.outcome].state]} size="xs">{OUTCOME[row.outcome].label}</Badge> },
  ...(['present', 'absent', 'paid_leave', 'unpaid_leave', 'week_off', 'holiday', 'working', 'paid'] as const).map((field): DataTableColumn<Row> => ({
    key: field, header: DAY_HEADER[field], width: 110, text: (row) => (row.days ? dayCount(row.days[field]) : '-'),
  })),
  { key: 'overtime', header: 'Overtime', width: 110, text: (row) => (row.days ? (row.days.overtime_minutes ? hoursLabel(row.days.overtime_minutes) : '0 h') : '-') },
  { key: 'gross', header: 'Gross Pay', width: 120, text: (row) => (row.gross === null ? '-' : formatMoney(row.gross)) },
  { key: 'net', header: 'Net Pay', width: 120, text: (row) => (row.net === null ? '-' : formatMoney(row.net)) },
  { key: 'reason', header: 'Why', width: 420, text: (row) => row.reason ?? '-' },
];
