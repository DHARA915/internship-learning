import type { DataTableColumn } from '@/components/common/DataTable';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { formatMoney } from '../../../shared/payroll.format';
import type { SalaryStructure } from '../types/salaryStructure.types';

export const SALARY_STRUCTURE_PRIMARY_COLUMN: DataTableColumn<SalaryStructure> = { key: 'name', header: 'Name', width: 240 };

/** Totals are on the sample basic pay (6,500), so every structure is compared on the same number. */
export const SALARY_STRUCTURE_COLUMNS: DataTableColumn<SalaryStructure>[] = [
  { key: 'component_count', header: 'Components', width: 130, text: (row) => String(row.component_count) },
  { key: 'allowances_total', header: 'Allowances', width: 140, text: (row) => formatMoney(row.allowances_total) },
  { key: 'deductions_total', header: 'Deductions', width: 140, text: (row) => formatMoney(row.deductions_total) },
  { key: 'description', header: 'Description', width: 300, text: (row) => row.description ?? '-' },
  {
    key: 'is_active', header: 'Status', width: 110, text: (row) => (row.is_active ? 'Active' : 'Archived'),
    cell: (row) => <Badge tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? 'Active' : 'Archived'}</Badge>,
  },
  { key: 'created_at', header: 'Created', width: 130, text: (row) => formatDate(row.created_at) },
];
