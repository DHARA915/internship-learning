import type { BadgeTone } from '@/components/ui/badge';
import type { TaskPriority } from '../types/task.types';

/** A task's priority (not a workflow state, so its own tones rather than `STATE_TONE`): Low grey, Medium amber, High red. */
export const TASK_PRIORITY: Record<TaskPriority, { label: string; tone: BadgeTone }> = {
  low: { label: 'Low', tone: 'neutral' },
  medium: { label: 'Medium', tone: 'warning' },
  high: { label: 'High', tone: 'danger' },
};

export const TASK_PRIORITY_OPTIONS = (Object.keys(TASK_PRIORITY) as TaskPriority[]).map((priority) => ({ value: priority, label: TASK_PRIORITY[priority].label }));
