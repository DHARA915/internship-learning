import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { taskService } from '@/modules/project';
import type { Task, TaskCreateBody, TaskParams, TaskUpdateBody } from '@/modules/project';
import { queryKeys } from '../queryKeys';

/** The tasks, paged and filtered (the server narrows the list to the viewer's own projects unless they hold company-wide access). */
export const useTasks = (params: TaskParams, enabled = true) =>
  useQuery({ queryKey: queryKeys.project.tasks(params), queryFn: () => taskService.list(params), placeholderData: keepPreviousData, enabled });

export const useTask = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.task(id ?? 0), queryFn: () => taskService.get(id!), enabled: id !== null });

/** What deleting this task would affect (its subtasks), for the delete-confirmation dialog. */
export const useTaskUsage = (id: number | null) =>
  useQuery({ queryKey: queryKeys.project.taskUsage(id ?? 0), queryFn: () => taskService.usage(id!), enabled: id !== null });

/** After any change every Tasks screen reloads (the module's `project` live topic). */
export function useTaskMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.project.all });
  return {
    create: useMutation({ mutationFn: (body: TaskCreateBody) => taskService.create(body), onSuccess: refresh }),
    update: useMutation({ mutationFn: (input: { id: number; body: TaskUpdateBody }) => taskService.update(input.id, input.body), onSuccess: refresh }),
    moveStatus: useMutation({ mutationFn: (input: { id: number; status: Task['status'] }) => taskService.updateStatus(input.id, input.status), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => taskService.remove(id), onSuccess: refresh }),
  };
}

/** A task's own checklist. */
export const useSubtasks = (taskId: number | null) =>
  useQuery({ queryKey: queryKeys.project.taskSubtasks(taskId ?? 0), queryFn: () => taskService.listSubtasks(taskId!), enabled: taskId !== null });

export function useSubtaskMutations(taskId: number) {
  const queryClient = useQueryClient();
  const setSubtasks = (subtasks: Awaited<ReturnType<typeof taskService.listSubtasks>>) => queryClient.setQueryData(queryKeys.project.taskSubtasks(taskId), subtasks);
  const refreshTasks = () => queryClient.invalidateQueries({ queryKey: queryKeys.project.all });
  return {
    add: useMutation({ mutationFn: (title: string) => taskService.addSubtask(taskId, title), onSuccess: (subtasks) => { setSubtasks(subtasks); refreshTasks(); } }),
    update: useMutation({
      mutationFn: (input: { id: number; body: { title?: string; is_done?: boolean } }) => taskService.updateSubtask(input.id, input.body),
      onSuccess: (subtasks) => { setSubtasks(subtasks); refreshTasks(); },
    }),
    remove: useMutation({ mutationFn: (id: number) => taskService.removeSubtask(id), onSuccess: (subtasks) => { setSubtasks(subtasks); refreshTasks(); } }),
  };
}
