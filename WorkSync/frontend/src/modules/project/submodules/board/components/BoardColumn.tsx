import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Badge } from '@/components/ui/badge';
import { FormField } from '@/components/common/form-field';
import { STATE_TONE, type StateName } from '@/components/common/stateColors';
import type { Task, TaskStatus } from '../../tasks/types/task.types';
import { BoardCard } from './BoardCard';

interface Props { status: TaskStatus; label: string; state: StateName; tasks: Task[]; droppable: boolean; draggable: (task: Task) => boolean; onCardClick: (task: Task) => void }

/** One of the Board's 4 fixed columns: its status name, a drop target for moving a task in, and its own search (by title or assignee). */
export function BoardColumn({ status, label, state, tasks, droppable, draggable, onCardClick }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !droppable });
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const shown = needle ? tasks.filter((task) => task.title.toLowerCase().includes(needle) || task.assignee_name?.toLowerCase().includes(needle)) : tasks;
  return (
    <div className="flex h-full w-72 shrink-0 flex-col rounded-lg bg-muted/40">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Badge tone={STATE_TONE[state]} size="round">{tasks.length}</Badge>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{label}</p>
      </div>
      <div className="border-b border-border px-2 py-1.5">
        <FormField type="search" name="search" value={search} onChange={setSearch} placeholder={`Search ${label}…`} inputClassName="h-7 w-full sm:w-full" />
      </div>
      <div ref={setNodeRef} className={`flex min-h-[120px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors ${isOver && droppable ? 'bg-primary/5' : ''}`}>
        {shown.map((task) => <BoardCard key={task.id} task={task} draggable={draggable(task)} onClick={() => onCardClick(task)} />)}
        {shown.length === 0 && <p className="px-2 py-4 text-center text-xs text-text-soft">{needle ? 'No matching tasks' : 'No tasks'}</p>}
      </div>
    </div>
  );
}
