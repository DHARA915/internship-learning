import { useEffect, useMemo, useState } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useProjects } from '@/hooks/queries/project/useProjects';
import { useTaskMutations, useTasks, useTaskUsage } from '@/hooks/queries/project/useTasks';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { DashboardHeader } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/common/form-field';
import { PageLoader } from '@/components/common/PageLoader';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { Badge } from '@/components/ui/badge';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useListValue } from '@/hooks/store/useListValue';
import { TaskFormDialog, type TaskFormTarget } from '../../tasks/components/TaskFormDialog';
import { SubtasksPanel } from '../../tasks/components/SubtasksPanel';
import { TASK_COLUMNS, TASK_PRIMARY_COLUMN } from '../../tasks/constants/task.columns';
import { TASK_STATUS } from '../../tasks/constants/task.status';
import type { Task, TaskStatus } from '../../tasks/types/task.types';
import { BoardColumn } from '../components/BoardColumn';

const COLUMNS = Object.keys(TASK_STATUS) as TaskStatus[];

/** Project → Board: one chosen project's tasks in the 4 fixed columns. Drag a card, or use "Move to" from its details. */
export default function BoardPage() {
  useDocumentTitle('Board');
  useLiveRefresh(LIVE_TOPICS.project, queryKeys.project.all);
  const { can, scopeOf, isSuperAdmin, employeeId } = usePermission();
  const canEdit = can(P.task.edit);
  const canDelete = can(P.task.delete);
  // Standard practice: the task's own manager edits its fields, but moving its status (dragging it, or "Move to ...") is its own
  // assignee's job (an unassigned task falls to its manager instead) — on top of holding the edit key at all.
  const canMoveStatus = (task: Task) => canEdit && (isSuperAdmin || (task.assignee_id ? task.assignee_id === employeeId : task.can.edit));
  const [projectId, setProjectId] = useListValue<number | null>('project.board', 'project', null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [form, setForm] = useState<TaskFormTarget>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const projects = useProjects({ page: 1, per_page: 100 }, can(P.project.view));
  const rows = useMemo(() => projects.data?.data ?? [], [projects.data]);
  useEffect(() => {
    if (rows.length > 0 && (projectId === null || !rows.some((project) => project.id === projectId))) setProjectId(rows[0]!.id);
  }, [projectId, rows, setProjectId]);
  const projectOptions = rows.map((project) => ({ value: String(project.id), label: project.title }));
  const selectedProject = rows.find((project) => project.id === projectId);
  // The project's own manager (and whoever may view everything) sees every task on the board; a plain member sees only what is assigned to them.
  const managesProject = !!selectedProject?.can.edit;
  const boardView = managesProject || scopeOf(P.task.view) === 'all' ? 'team' : 'own';

  const tasks = useTasks({ project_id: projectId ?? undefined, view: boardView, page: 1, per_page: 100 }, projectId !== null && can(P.task.view));
  const mutations = useTaskMutations();
  const usage = useTaskUsage(deleting?.id ?? null);
  const taskRows = tasks.data?.data ?? [];
  const viewed = taskRows.find((row) => row.id === viewing);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const moveTo = (task: Task, status: TaskStatus) => {
    if (status === task.status) return;
    if (status === 'done' && task.subtask_count > task.subtask_done_count) {
      toast.error(`Finish every subtask of "${task.title}" before moving it to Done.`);
      return;
    }
    mutations.moveStatus.mutate({ id: task.id, status }, {
      onSuccess: () => toast.success(`"${task.title}" moved to ${TASK_STATUS[status].label}.`),
      onError: (error) => toast.error(error.message),
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return;
    const task = taskRows.find((row) => String(row.id) === String(active.id));
    if (!task || !canMoveStatus(task)) return;
    moveTo(task, over.id as TaskStatus);
  };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  return (
    <div>
      <DashboardHeader title="Board" subtitle="Drag a task to move it to another column." />
      {!projects.isPending && rows.length === 0 && <EmptyState title="No project to show a board for yet." />}
      {rows.length > 0 && (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-2">
            <div className="max-w-sm flex-1">
              <FormField type="select" name="project" id="board-project" label="Project" value={projectId ? String(projectId) : ''}
                options={projectOptions} clearable={false} onChange={(value) => setProjectId(value ? Number(value) : null)} />
            </div>
            {selectedProject && (
              <Badge tone={managesProject ? 'primary' : 'neutral'} className="mb-[9px]">
                {managesProject ? 'You manage this project' : 'Your tasks only'}
              </Badge>
            )}
          </div>
          {tasks.isPending ? <PageLoader inline /> : (
            <DndContext sensors={sensors} onDragEnd={onDragEnd}>
              <div className="flex h-[calc(100vh-260px)] gap-3 overflow-x-auto pb-2">
                {COLUMNS.map((status) => (
                  <BoardColumn key={status} status={status} label={TASK_STATUS[status].label} state={TASK_STATUS[status].state}
                    tasks={taskRows.filter((task) => task.status === status)} draggable={canMoveStatus} droppable={canEdit} onCardClick={(task) => setViewing(task.id)} />
                ))}
              </div>
            </DndContext>
          )}
        </>
      )}

      {viewed && (() => {
        const index = COLUMNS.indexOf(viewed.status);
        const next = COLUMNS[index + 1];
        return (
          <RecordDetailDialog title={viewed.title} size="xl" onClose={() => setViewing(null)} nav={detailNav(taskRows, viewed, setViewing)}
            facts={[
              ...factsFromColumns([TASK_PRIMARY_COLUMN, ...TASK_COLUMNS], viewed),
              { label: 'Description', value: viewed.description, wide: true },
            ]}
            actions={[
              next && { label: `Move to ${TASK_STATUS[next].label}`, disabled: !canMoveStatus(viewed) || mutations.moveStatus.isPending, onClick: () => moveTo(viewed, next) },
              canEdit && viewed.can.edit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', task: viewed }); } },
              canDelete && viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => setDeleting(viewed) },
            ]}>
            <SubtasksPanel taskId={viewed.id} canToggle={canMoveStatus(viewed)} canManage={canEdit && viewed.can.edit} />
          </RecordDetailDialog>
        );
      })()}

      <TaskFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </div>
  );
}
