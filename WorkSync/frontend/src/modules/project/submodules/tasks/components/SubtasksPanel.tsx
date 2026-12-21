import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { FormField } from '@/components/common/form-field';
import { ListPage } from '@/components/common/ListPage';
import { useSubtaskMutations, useSubtasks } from '@/hooks/queries/project/useTasks';
import { cn } from '@/lib/cn';
import type { Subtask } from '../types/task.types';
import { SubtaskFormDialog } from './SubtaskFormDialog';

interface Props {
  taskId: number;
  /** Only the task's own assignee ticks a step done or not (an unassigned task falls to its project's manager instead). */
  canToggle: boolean;
  /** Only the task's own project manager adds or removes a subtask. */
  canManage: boolean;
}

/** A task's own checklist: only its own assignee ticks a step done, only the project's manager adds or removes one. */
export function SubtasksPanel({ taskId, canToggle, canManage }: Props) {
  const subtasks = useSubtasks(taskId);
  const { update, remove } = useSubtaskMutations(taskId);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Subtask | null>(null);
  const rows = subtasks.data ?? [];
  const doneCount = rows.filter((subtask) => subtask.is_done).length;

  const toggle = (subtask: Subtask) => update.mutate({ id: subtask.id, body: { is_done: !subtask.is_done } }, { onError: (error) => toast.error(error.message) });
  const removeSubtask = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, { onSuccess: () => { toast.success('Subtask deleted.'); setDeleting(null); }, onError: (error) => { toast.error(error.message); setDeleting(null); } });
  };

  const primaryColumn: DataTableColumn<Subtask> = {
    key: 'title', header: 'Subtask', width: 280,
    text: (subtask) => subtask.title,
    cell: (subtask) => (
      <label className="flex items-center gap-2">
        <FormField type="checkbox" name={`subtask-${subtask.id}`} aria-label={`Mark "${subtask.title}" ${subtask.is_done ? 'not done' : 'done'}`}
          value={subtask.is_done} disabled={!canToggle} onChange={() => toggle(subtask)} />
        <span className={cn(subtask.is_done && 'text-text-soft line-through')}>{subtask.title}</span>
      </label>
    ),
  };

  return (
    <ListPage<Subtask>
      title="Subtasks" embedded summary={<h3 className="mb-2 text-sm font-semibold">Subtasks ({doneCount}/{rows.length})</h3>}
      createLabel="Add Subtask" onCreate={canManage ? () => setAdding(true) : undefined}
      rows={rows} loading={subtasks.isPending} error={subtasks.isError ? (subtasks.error as Error) : null} onRetry={() => void subtasks.refetch()}
      primaryColumn={primaryColumn} columns={[]} emptyTitle="No subtasks yet."
      rowActions={canManage ? (subtask) => <RowActionButton tone="danger" label={`Delete ${subtask.title}`} onClick={() => setDeleting(subtask)}><Trash2 /></RowActionButton> : undefined}
    >
      <SubtaskFormDialog taskId={taskId} open={adding} onClose={() => setAdding(false)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={remove.isPending} onConfirm={removeSubtask} onOpenChange={(open) => !open && setDeleting(null)}
        message={deleting ? `Are you sure you want to delete "${deleting.title}"? This cannot be undone.` : ''} />
    </ListPage>
  );
}
