import type { DataTableColumn } from '@/components/common/DataTable';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { PAY_TYPE_LABEL } from './salaryStructure.options';
import type { SalaryStructure } from '../types/salaryStructure.types';

export const SALARY_STRUCTURE_PRIMARY_COLUMN: DataTableColumn<SalaryStructure> = { key: 'name', header: 'Name', width: 240 };

export const SALARY_STRUCTURE_COLUMNS: DataTableColumn<SalaryStructure>[] = [
  { key: 'pay_type', header: 'Pay Type', width: 110, text: (row) => PAY_TYPE_LABEL[row.pay_type] },
  { key: 'basic_percent', header: 'Basic', width: 90, text: (row) => (row.basic_percent === null ? '-' : `${row.basic_percent}% of CTC`) },
  { key: 'component_count', header: 'Components', width: 130, text: (row) => String(row.component_count) },
  { key: 'allowance_count', header: 'Allowances', width: 120, text: (row) => String(row.allowance_count) },
  { key: 'deduction_count', header: 'Deductions', width: 120, text: (row) => String(row.deduction_count) },
  { key: 'employer_count', header: 'Employer', width: 110, text: (row) => String(row.employer_count) },
  { key: 'contract_count', header: 'Contracts', width: 110, text: (row) => String(row.contract_count) },
  { key: 'description', header: 'Description', width: 300, text: (row) => row.description ?? '-' },
  {
    key: 'is_active', header: 'Status', width: 110, text: (row) => (row.is_active ? 'Active' : 'Inactive'),
    cell: (row) => <Badge tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? 'Active' : 'Inactive'}</Badge>,
  },
  { key: 'created_at', header: 'Created', width: 130, text: (row) => formatDate(row.created_at) },
];
