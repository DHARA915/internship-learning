import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { Subtask, Task, TaskCreateBody, TaskPage, TaskParams, TaskUpdateBody } from '../types/task.types';

const api = endpoints.project;

/** Project → Tasks: one piece of work inside a project, and its own checklist of subtasks. */
export const taskService = {
  async list(params: TaskParams): Promise<TaskPage> { return (await httpClient.get<TaskPage>(api.tasks + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<Task> { return (await httpClient.get<Task>(api.task(id))).data; },
  async create(body: TaskCreateBody): Promise<Task> { return (await httpClient.post<Task>(api.tasks, body)).data; },
  async update(id: number, body: TaskUpdateBody): Promise<Task> { return (await httpClient.put<Task>(api.task(id), body)).data; },
  async updateStatus(id: number, status: Task['status']): Promise<Task> { return (await httpClient.put<Task>(api.taskStatus(id), { status })).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.taskUsage(id))).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.task(id)); },

  async listSubtasks(taskId: number): Promise<Subtask[]> { return (await httpClient.get<Subtask[]>(api.taskSubtasks(taskId))).data; },
  async addSubtask(taskId: number, title: string): Promise<Subtask[]> { return (await httpClient.post<Subtask[]>(api.taskSubtasks(taskId), { title })).data; },
  async updateSubtask(id: number, body: { title?: string; is_done?: boolean }): Promise<Subtask[]> { return (await httpClient.put<Subtask[]>(api.taskSubtask(id), body)).data; },
  async removeSubtask(id: number): Promise<Subtask[]> { return (await httpClient.delete<Subtask[]>(api.taskSubtask(id))).data; },
};
