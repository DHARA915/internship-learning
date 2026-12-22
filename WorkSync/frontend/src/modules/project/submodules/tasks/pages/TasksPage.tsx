import { useCallback, useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useProjectMemberCandidates, useProjects } from '@/hooks/queries/project/useProjects';
import { useTaskMutations, useTasks, useTaskUsage } from '@/hooks/queries/project/useTasks';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useListValue } from '@/hooks/store/useListValue';
import { TASK_COLUMNS, TASK_PRIMARY_COLUMN, TASK_PROJECT_COLUMN, taskFilterSections, taskStatusColumn } from '../constants/task.columns';
import { TASK_QUICK_FILTERS, TASK_STATUS } from '../constants/task.status';
import type { Task, TaskPriority, TaskStatus } from '../types/task.types';
import { TaskFormDialog, type TaskFormTarget } from '../components/TaskFormDialog';
import { SubtasksPanel } from '../components/SubtasksPanel';

const TASKS_LIVE = { topic: LIVE_TOPICS.project, queryKey: queryKeys.project.all } as const;
const LIST_KEY = 'project.tasks';
type TaskView = 'own' | 'team';
const TAB_LABEL: Record<TaskView, string> = { own: 'My Tasks', team: 'Team Tasks' };

/**
 * Project → Tasks: "My Tasks" is assignee-scoped (only tasks assigned to the viewer, wherever the project); a project's own manager (or
 * HR) also gets a "Team Tasks" tab, every task of the projects they manage (HR: every task in the company), whoever it is assigned to —
 * where Create Task lives, since creating needs that same manager relationship. Nobody edits or deletes a task assigned to themselves.
 */
export default function TasksPage() {
  useDocumentTitle('Tasks');
  const { can, scopeOf, isSuperAdmin, employeeId } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<TaskFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [statusAsk, setStatusAsk] = useState<{ task: Task; status: TaskStatus } | null>(null);
  const mutations = useTaskMutations();
  const usage = useTaskUsage(deleting?.id ?? null);

  // Only someone who may manage a project's tasks at all (a reporting manager or HR), or view everyone's, gets the Team tab; the Super Admin
  // already sees and manages everything in one place and gets no tab split at all.
  const views: TaskView[] = !isSuperAdmin && (can(P.task.create) || scopeOf(P.task.view) === 'all') ? ['own', 'team'] : ['own'];
  const [chosenView, setChosenView] = useListValue<TaskView>(LIST_KEY, 'tab', 'own');
  const view = views.includes(chosenView) ? chosenView : 'own';

  const tasks = useTasks({
    search: search || undefined, project_id: filters.project_id ? Number(filters.project_id) : undefined,
    status: (filters.status as TaskStatus) || undefined, priority: (filters.priority as TaskPriority) || undefined,
    assignee_id: view === 'team' && filters.assignee_id ? Number(filters.assignee_id) : undefined, view, page: list.page, per_page: list.perPage,
  }, can(P.task.view));
  const projects = useProjects({ page: 1, per_page: 100 }, can(P.project.view));
  // On Team Tasks, the Assignee filter offers only the members of the projects the viewer manages — not the whole company.
  const memberCandidates = useProjectMemberCandidates(view === 'team');
  const managedMemberIds = useMemo(() => {
    const ids = new Set<number>();
    for (const project of projects.data?.data ?? []) if (project.can.edit) { for (const memberId of project.manager_ids) ids.add(memberId); for (const memberId of project.member_ids) ids.add(memberId); }
    return ids;
  }, [projects.data]);
  const assigneeOptions = useMemo(
    () => (view === 'team' ? memberCandidates.filter((employee) => managedMemberIds.has(employee.id)).map((employee) => ({ value: String(employee.id), label: employee.name })) : undefined),
    [view, memberCandidates, managedMemberIds],
  );
  const sections = useMemo(
    () => taskFilterSections((projects.data?.data ?? []).map((project) => ({ value: String(project.id), label: project.title })), assigneeOptions),
    [projects.data, assigneeOptions],
  );
  const chips = describeFilters(sections, filters);
  const rows = tasks.data?.data ?? [];
  const allowed = { create: can(P.task.create) && (isSuperAdmin || view === 'team'), edit: can(P.task.edit), delete: can(P.task.delete) };
  // Standard practice: the task's own manager edits its fields, but moving its status is its own assignee's job (an unassigned task
  // falls to its manager instead, since nobody else could ever move it) — on top of holding the edit key at all.
  const canMoveStatus = useCallback(
    (task: Task) => allowed.edit && (isSuperAdmin || (task.assignee_id ? task.assignee_id === employeeId : task.can.edit)),
    [allowed.edit, isSuperAdmin, employeeId],
  );

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };
  const askStatus = (task: Task, status: TaskStatus) => {
    if (status === 'done' && task.subtask_count > task.subtask_done_count) {
      toast.error(`Finish every subtask of "${task.title}" before moving it to Done.`);
      return;
    }
    setStatusAsk({ task, status });
  };
  const confirmStatus = () => {
    if (!statusAsk) return;
    const { task, status } = statusAsk;
    mutations.moveStatus.mutate({ id: task.id, status }, {
      onSuccess: () => { toast.success(`"${task.title}" moved to ${TASK_STATUS[status].label}.`); setStatusAsk(null); },
      onError: (error) => { toast.error(error.message); setStatusAsk(null); },
    });
  };
  const columns = useMemo(
    () => [TASK_PROJECT_COLUMN, ...TASK_COLUMNS.filter((column) => column.key !== 'status'), taskStatusColumn(askStatus, canMoveStatus)],
    [canMoveStatus],
  );

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Task>
      live={TASKS_LIVE} columnsKey={`project.tasks.${view}`} title="Tasks" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Create Task" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={tasks.isPending} error={tasks.isError ? (tasks.error as Error) : null} onRetry={() => void tasks.refetch()}
      primaryColumn={TASK_PRIMARY_COLUMN} columns={columns} rowAccent={(task) => STATE_LOOK[TASK_STATUS[task.status].state].edge}
      emptyTitle={view === 'team' ? 'No tasks in the projects you manage yet' : 'No tasks assigned to you yet'} onRowClick={(task) => setViewing(task.id)}
      tabs={views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosenView(tabValue as TaskView)} className="mb-3">
          <TabsList look="sub" aria-label="Tasks view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      quickFilters={<QuickFilters label="Status" items={TASK_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.delete ? (task) => (
        <>
          {allowed.edit && task.can.edit && <RowActionButton label={`Edit ${task.title}`} onClick={() => setForm({ mode: 'edit', task })}><SquarePen /></RowActionButton>}
          {allowed.delete && task.can.delete && <RowActionButton tone="danger" label={`Delete ${task.title}`} onClick={() => setDeleting(task)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(tasks.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={tasks.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Tasks" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="xl" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          heading={{ title: viewed.title, subtitle: viewed.project_title, look: 'record' }}
          facts={[
            ...factsFromColumns([TASK_PRIMARY_COLUMN, ...TASK_COLUMNS], viewed),
            { label: 'Description', value: viewed.description, wide: true },
          ]}
          actions={[
            allowed.edit && viewed.can.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', task: viewed }); } },
            allowed.delete && viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => setDeleting(viewed) },
          ]}>
          <SubtasksPanel taskId={viewed.id} canToggle={canMoveStatus(viewed)} canManage={allowed.edit && viewed.can.edit} />
        </RecordDetailDialog>
      )}
      <TaskFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
      <ActionDialog open={!!statusAsk} busy={mutations.moveStatus.isPending} onConfirm={confirmStatus} onOpenChange={(open) => !open && setStatusAsk(null)}
        message={statusAsk ? `Move "${statusAsk.task.title}" to ${TASK_STATUS[statusAsk.status].label}?` : ''} />
    </ListPage>
  );
}
