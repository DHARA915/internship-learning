import { STATE_LOOK, type StateName } from '@/components/common/stateColors';
import type { QuickFilter } from '@/components/common/QuickFilters';
import type { TaskStatus } from '../types/task.types';

/** A task's status, the Board's fixed columns, in order: To Do grey, In Progress teal, Review purple, Done green. */
export const TASK_STATUS: Record<TaskStatus, { label: string; state: StateName }> = {
  todo: { label: 'To Do', state: 'none' },
  in_progress: { label: 'In Progress', state: 'working' },
  review: { label: 'Review', state: 'waiting' },
  done: { label: 'Done', state: 'confirmed' },
};

export const TASK_STATUS_OPTIONS = (Object.keys(TASK_STATUS) as TaskStatus[]).map((status) => ({ value: status, label: TASK_STATUS[status].label }));

/** The chips above the Tasks list: To Do, In Progress, Review, Done. */
export const TASK_QUICK_FILTERS: QuickFilter[] = (Object.keys(TASK_STATUS) as TaskStatus[]).map((status) => ({
  key: 'status', value: status, label: TASK_STATUS[status].label, dot: STATE_LOOK[TASK_STATUS[status].state].dot, text: STATE_LOOK[TASK_STATUS[status].state].text,
}));
