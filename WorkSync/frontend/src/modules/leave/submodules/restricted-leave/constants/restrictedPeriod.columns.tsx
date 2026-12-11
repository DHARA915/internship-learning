import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { formatDate } from '@/utils/date';
import { yearOptions } from '../../../shared/leave.format';
import type { RestrictedPeriod } from '../types/restrictedPeriod.types';

const list = (names: string[], whenEmpty: string) => (names.length ? names.join(', ') : whenEmpty);

export const RESTRICTED_PERIOD_PRIMARY_COLUMN: DataTableColumn<RestrictedPeriod> = { key: 'title', header: 'Title', width: 200 };

export const RESTRICTED_PERIOD_COLUMNS: DataTableColumn<RestrictedPeriod>[] = [
  { key: 'start_date', header: 'Start Date', width: 120, text: (row) => formatDate(row.start_date) },
  { key: 'end_date', header: 'End Date', width: 120, text: (row) => formatDate(row.end_date) },
  { key: 'department_names', header: 'Departments', width: 190, text: (row) => list(row.department_names, 'All departments') },
  { key: 'job_position_names', header: 'Job Positions', width: 190, text: (row) => list(row.job_position_names, 'All job positions') },
  { key: 'allowed_leave_type_names', header: 'Still Allowed', width: 190, text: (row) => list(row.allowed_leave_type_names, 'None') },
  { key: 'description', header: 'Description', width: 220, text: (row) => row.description },
];

/** "Filter Restricted Leave Periods": the year. */
export const restrictedPeriodFilterSections = (): FilterSection[] => [{ fields: [{ key: 'year', label: 'Year', type: 'select', options: yearOptions() }] }];
