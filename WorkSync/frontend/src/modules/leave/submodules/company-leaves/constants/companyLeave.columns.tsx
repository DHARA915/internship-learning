import type { DataTableColumn } from '@/components/common/DataTable';
import { describeWeeklyOff, WEEKDAY_OPTIONS } from '../../../shared/leave.format';
import type { CompanyLeave } from '../../../shared/leave.types';

export const COMPANY_LEAVE_PRIMARY_COLUMN: DataTableColumn<CompanyLeave> = { key: 'rule', header: 'Weekly Off', width: 200, text: describeWeeklyOff };

export const COMPANY_LEAVE_COLUMNS: DataTableColumn<CompanyLeave>[] = [
  { key: 'weekday', header: 'Day', width: 140, text: (row) => WEEKDAY_OPTIONS.find((option) => option.value === String(row.weekday))?.label },
  { key: 'week_of_month', header: 'Week of the Month', width: 170, text: (row) => (row.week_of_month ? `${row.week_of_month === 1 ? '1st' : row.week_of_month === 2 ? '2nd' : row.week_of_month === 3 ? '3rd' : `${row.week_of_month}th`}` : 'Every week') },
  { key: 'company_name', header: 'Company', width: 180, text: (row) => row.company_name ?? 'All companies' },
];
