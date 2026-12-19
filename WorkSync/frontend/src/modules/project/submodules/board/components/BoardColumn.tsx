import { useDroppable } from '@dnd-kit/core';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE, type StateName } from '@/components/common/stateColors';
import type { Task, TaskStatus } from '../../tasks/types/task.types';
import { BoardCard } from './BoardCard';

interface Props { status: TaskStatus; label: string; state: StateName; tasks: Task[]; droppable: boolean; draggable: boolean; onCardClick: (task: Task) => void }

/** One of the Board's 4 fixed columns: a task's status, and a drop target for moving one in. */
export function BoardColumn({ status, label, state, tasks, droppable, draggable, onCardClick }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !droppable });
  return (
    <div className="flex h-full w-72 shrink-0 flex-col rounded-lg bg-muted/40">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Badge tone={STATE_TONE[state]} size="round">{tasks.length}</Badge>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{label}</p>
      </div>
      <div ref={setNodeRef} className={`flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors ${isOver && droppable ? 'bg-primary/5' : ''}`}>
        {tasks.map((task) => <BoardCard key={task.id} task={task} draggable={draggable} onClick={() => onCardClick(task)} />)}
        {tasks.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-soft">No tasks</p>}
      </div>
    </div>
  );
}
