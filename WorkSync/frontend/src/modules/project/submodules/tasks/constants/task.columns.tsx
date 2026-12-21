import { ClipboardList } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { FormField } from '@/components/common/form-field';
import { STATE_TONE } from '@/components/common/stateColors';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { Task, TaskStatus } from '../types/task.types';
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

/**
 * The Status column as a changeable dropdown (asks for confirmation before saving — the page wires the confirm step): standard practice
 * is the task's own manager edits its fields, but moving its status is its own assignee's job, so `canChange` is a per-task predicate
 * (an unassigned task falls to its manager instead), not a blanket page-level flag. The plain Badge in `TASK_COLUMNS` above is used
 * wherever the status is only shown, not changed (the Board's detail facts).
 */
export function taskStatusColumn(onStatus: (task: Task, status: TaskStatus) => void, canChange: (task: Task) => boolean): DataTableColumn<Task> {
  return {
    key: 'status', header: 'Status', width: 150, text: (task) => TASK_STATUS[task.status].label,
    cell: (task) => (
      // The cell has no stopPropagation of its own (unlike the selection/actions columns), so this one stops it here: without it,
      // opening the dropdown would also fire the row's own click and open the detail window underneath it.
      <span onClick={(event) => event.stopPropagation()}>
        <FormField type="select" compact name={`task-status-${task.id}`} aria-label={`Status of ${task.title}`} value={task.status} clearable={false}
          options={TASK_STATUS_OPTIONS} disabled={!canChange(task)} onChange={(value) => value && value !== task.status && onStatus(task, value as TaskStatus)} />
      </span>
    ),
  };
}

/** The standalone Tasks page's own Project column, naming which project the task belongs to (redundant inside a project's own panel, so that one leaves it out). */
export const TASK_PROJECT_COLUMN: DataTableColumn<Task> = { key: 'project_title', header: 'Project', width: 200, text: (task) => task.project_title };

/**
 * The Filter drawer of the standalone Tasks list; the project list comes from the server. On the Team Tasks tab, `assignees` (the
 * members of the projects the viewer manages) adds an Assignee field too — there is no point offering it on My Tasks, where every row
 * is already the viewer's own.
 */
export const taskFilterSections = (projects: Option[], assignees?: Option[]): FilterSection[] => [
  {
    title: 'Task', icon: <ClipboardList className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: TASK_STATUS_OPTIONS },
      { key: 'priority', label: 'Priority', type: 'select', options: TASK_PRIORITY_OPTIONS },
      { key: 'project_id', label: 'Project', type: 'select', options: projects },
      ...(assignees ? [{ key: 'assignee_id', label: 'Assignee', type: 'select' as const, options: assignees }] : []),
    ],
  },
];
