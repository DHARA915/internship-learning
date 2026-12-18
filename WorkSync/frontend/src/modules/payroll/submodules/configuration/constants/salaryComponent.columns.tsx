import type { DataTableColumn } from '@/components/common/DataTable';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { CALC_LABEL } from './salaryComponent.options';
import { describeValue } from '../../../shared/payroll.format';
import type { SalaryComponent } from '../types/salaryComponent.types';

export const SALARY_COMPONENT_PRIMARY_COLUMN: DataTableColumn<SalaryComponent> = { key: 'name', header: 'Name', width: 240 };

export const SALARY_COMPONENT_COLUMNS: DataTableColumn<SalaryComponent>[] = [
  { key: 'calc_type', header: 'Calculation', width: 160, text: (row) => CALC_LABEL[row.calc_type] },
  { key: 'value', header: 'Value', width: 140, text: (row) => describeValue(row.calc_type, row.value) },
  { key: 'description', header: 'Description', width: 300, text: (row) => row.description ?? '-' },
  {
    key: 'is_active', header: 'Status', width: 110, text: (row) => (row.is_active ? 'Active' : 'Archived'),
    cell: (row) => <Badge tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? 'Active' : 'Archived'}</Badge>,
  },
  { key: 'created_at', header: 'Created', width: 130, text: (row) => formatDate(row.created_at) },
];
