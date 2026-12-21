import { Clock } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { Timesheet } from '../types/timesheet.types';

export const TIMESHEET_PRIMARY_COLUMN: DataTableColumn<Timesheet> = { key: 'task_title', header: 'Task', width: 220, text: (timesheet) => timesheet.task_title };

/** Columns shared by the standalone Timesheets list; its own Project column is added in front. */
export const TIMESHEET_COLUMNS: DataTableColumn<Timesheet>[] = [
  { key: 'date', header: 'Date', width: 130, text: (timesheet) => formatDate(timesheet.date) },
  { key: 'hours', header: 'Hours', width: 90, text: (timesheet) => String(timesheet.hours) },
  { key: 'employee_name', header: 'Employee', width: 150, text: (timesheet) => timesheet.employee_name },
];

export const TIMESHEET_PROJECT_COLUMN: DataTableColumn<Timesheet> = { key: 'project_title', header: 'Project', width: 200, text: (timesheet) => timesheet.project_title };

/** The Filter drawer of the standalone Timesheets list; the project and task lists come from the server. */
export const timesheetFilterSections = (projects: Option[], tasks: Option[]): FilterSection[] => [
  {
    title: 'Timesheet', icon: <Clock className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'project_id', label: 'Project', type: 'select', options: projects },
      { key: 'task_id', label: 'Task', type: 'select', options: tasks },
      { key: 'date_from', label: 'Date', type: 'dateRange', toKey: 'date_to' },
    ],
  },
];
