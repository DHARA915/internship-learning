import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { formatDays, yearOptions } from '../../../shared/leave.format';
import type { Holiday } from '../../../shared/leave.types';

export const HOLIDAY_PRIMARY_COLUMN: DataTableColumn<Holiday> = { key: 'name', header: 'Holiday', width: 200 };

export const HOLIDAY_COLUMNS: DataTableColumn<Holiday>[] = [
  { key: 'start_date', header: 'Start Date', width: 120, text: (row) => formatDate(row.start_date) },
  { key: 'end_date', header: 'End Date', width: 120, text: (row) => formatDate(row.end_date) },
  { key: 'days', header: 'Days', width: 90, text: (row) => formatDays(row.days) },
  {
    key: 'is_recurring', header: 'Repeats Yearly', width: 130, text: (row) => (row.is_recurring ? 'Yes' : 'No'),
    cell: (row) => <Badge tone={row.is_recurring ? 'success' : 'neutral'}>{row.is_recurring ? 'Yearly' : 'This year only'}</Badge>,
  },
  { key: 'is_for_all', header: 'Available For', width: 150, text: (row) => (row.is_for_all ? 'Everyone' : `${row.audience_count} chosen`) },
  { key: 'company_name', header: 'Company', width: 160, text: (row) => row.company_name ?? 'All companies' },
];

/** "Filter Holidays": the year (a recurring holiday is in every year). */
export const holidayFilterSections = (): FilterSection[] => [{ fields: [{ key: 'year', label: 'Year', type: 'select', options: yearOptions() }] }];
