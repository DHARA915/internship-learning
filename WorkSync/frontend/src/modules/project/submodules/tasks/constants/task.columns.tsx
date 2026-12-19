import { ClipboardList } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { Task } from '../types/task.types';
import { TASK_PRIORITY, TASK_PRIORITY_OPTIONS } from './task.priority';
import { TASK_STATUS, TASK_STATUS_OPTIONS } from './task.status';

export const TASK_PRIMARY_COLUMN: DataTableColumn<Task> = { key: 'title', header: 'Task', width: 220, text: (task) => task.title };

/** Columns shared by the standalone Tasks list and the Tasks panel embedded in a project's details (which leaves out the Project column). */
export const TASK_COLUMNS: DataTableColumn<Task>[] = [
  { key: 'assignee', header: 'Assignee', width: 150, text: (task) => task.assignee_name ?? 'Unassigned' },
  {
    key: 'priority', header: 'Priority', width: 100, text: (task) => TASK_PRIORITY[task.priority].label,
    cell: (task) => <Badge tone={TASK_PRIORITY[task.priority].tone}>{TASK_PRIORITY[task.priority].label}</Badge>,
  },
  { key: 'subtasks', header: 'Subtasks', width: 90, text: (task) => (task.subtask_count ? `${task.subtask_done_count}/${task.subtask_count}` : '-') },
  { key: 'due_date', header: 'Due Date', width: 130, text: (task) => (task.due_date ? formatDate(task.due_date) : '-') },
  {
    key: 'status', header: 'Status', width: 120, text: (task) => TASK_STATUS[task.status].label,
    cell: (task) => <Badge tone={STATE_TONE[TASK_STATUS[task.status].state]}>{TASK_STATUS[task.status].label}</Badge>,
  },
];

/** The standalone Tasks page's own Project column, naming which project the task belongs to (redundant inside a project's own panel, so that one leaves it out). */
export const TASK_PROJECT_COLUMN: DataTableColumn<Task> = { key: 'project_title', header: 'Project', width: 200, text: (task) => task.project_title };

/** The Filter drawer of the standalone Tasks list; the project list comes from the server. */
export const taskFilterSections = (projects: Option[]): FilterSection[] => [
  {
    title: 'Task', icon: <ClipboardList className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: TASK_STATUS_OPTIONS },
      { key: 'priority', label: 'Priority', type: 'select', options: TASK_PRIORITY_OPTIONS },
      { key: 'project_id', label: 'Project', type: 'select', options: projects },
    ],
  },
];
