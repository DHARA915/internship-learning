import type { DataTableColumn } from '@/components/common/DataTable';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { employeeLabel } from '@/components/common/EmployeesField';
import { STATE_TONE, type StateName } from '@/components/common/stateColors';
import { formatMoney } from '../../../shared/payroll.format';
import type { GenerateOutcome, GeneratePreviewRow } from '../types/payslip.types';

type Row = GeneratePreviewRow & { id: number };

/** What each result of the preview means, and the one colour it always has: new = green, made again = amber, skipped = red. */
export const OUTCOME: Record<GenerateOutcome, { label: string; state: StateName }> = {
  create: { label: 'Will create', state: 'confirmed' }, refresh: { label: 'Will make again', state: 'pending' }, skip: { label: 'Skipped', state: 'rejected' },
};
const personLabel = (row: Row) => employeeLabel({ name: row.employee_name, badge_id: row.badge_id });

export const GENERATE_PRIMARY_COLUMN: DataTableColumn<Row> = {
  key: 'employee', header: 'Employee', width: 220, text: personLabel,
  cell: (row) => <span className="flex items-center gap-2"><Avatar size="xs" alt={row.employee_name} /><span className="truncate">{personLabel(row)}</span></span>,
};

export const GENERATE_COLUMNS: DataTableColumn<Row>[] = [
  { key: 'outcome', header: 'Result', width: 140, text: (row) => OUTCOME[row.outcome].label, cell: (row) => <Badge tone={STATE_TONE[OUTCOME[row.outcome].state]} size="xs">{OUTCOME[row.outcome].label}</Badge> },
  { key: 'gross', header: 'Gross Pay', width: 120, text: (row) => (row.gross === null ? null : formatMoney(row.gross)) },
  { key: 'net', header: 'Net Pay', width: 120, text: (row) => (row.net === null ? null : formatMoney(row.net)) },
  { key: 'reason', header: 'Why', width: 420, text: (row) => row.reason },
];
