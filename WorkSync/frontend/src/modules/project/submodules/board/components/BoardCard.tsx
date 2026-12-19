import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { TASK_PRIORITY } from '../../tasks/constants/task.priority';
import type { Task } from '../../tasks/types/task.types';

/** One task card on the Board; draggable while the viewer may move tasks at all. */
export function BoardCard({ task, draggable, onClick }: { task: Task; draggable: boolean; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: String(task.id), disabled: !draggable });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform) }} {...(draggable ? { ...attributes, ...listeners } : {})}
      className={`touch-none rounded-lg border border-border bg-card p-3 text-sm shadow-sm transition-shadow hover:shadow-md ${draggable ? 'cursor-grab active:cursor-grabbing' : ''} ${isDragging ? 'z-10 opacity-60 shadow-md' : ''}`}>
      <Button variant="bare" onClick={onClick} className="flex w-full flex-col items-start gap-1.5 text-left">
        <span className="truncate font-medium text-foreground">{task.title}</span>
        <span className="flex w-full items-center justify-between gap-2">
          <Badge tone={TASK_PRIORITY[task.priority].tone} size="xs">{TASK_PRIORITY[task.priority].label}</Badge>
          {task.due_date && <span className="truncate text-xs text-text-soft">{formatDate(task.due_date)}</span>}
        </span>
        <span className="truncate text-xs text-text-soft">{task.assignee_name ?? 'Unassigned'}</span>
        {task.subtask_count > 0 && <span className="text-xs text-text-soft">{task.subtask_done_count}/{task.subtask_count} subtasks</span>}
      </Button>
    </div>
  );
}
