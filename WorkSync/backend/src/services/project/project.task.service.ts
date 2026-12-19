import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { taskRepository as repo } from '../../repositories/project/project.task.repository.js';
import { subtaskCreateSchema, subtaskUpdateSchema, taskCreateSchema, taskStatusSchema, taskUpdateSchema, type TaskQuery } from '../../validators/project/project.task.validator.js';
import type { ResolvedAccess, ScopeCtx } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, projectChanged } from './project.shared.js';

const keys = PERMISSION_KEYS.task;

async function findOr404(id: number, ctx: ScopeCtx) {
  const task = await repo.findById(id, ctx);
  if (!task) throw AppError.notFound('This task no longer exists, or is outside what you may view. Reload the list to see the current ones.');
  return task;
}

/** No scope check: for returning a record right after the actor's own write, whose authorization was already checked. */
async function mustFind(id: number) {
  const task = await repo.findById(id);
  if (!task) throw AppError.notFound('This task no longer exists.');
  return task;
}

async function findSubtaskOr404(id: number) {
  const subtask = await repo.findSubtaskById(id);
  if (!subtask) throw AppError.notFound('This subtask no longer exists. Reload the list to see the current ones.');
  return subtask;
}

/** The chosen assignee must still be an active employee. */
async function checkAssignee(assigneeId: number | null) {
  if (assigneeId === null) return;
  if (!(await repo.employeeExists(assigneeId))) throw invalid({ assignee_id: 'This employee no longer exists or is inactive. Reload and choose again.' });
}

/** With "own" scope, a task can only be opened inside a project the actor is themselves a member of. */
async function checkCanCreateIn(access: ResolvedAccess, projectId: number) {
  if (accessService.scopeOf(access, keys.create) === 'all') return;
  const employeeId = access.employeeId;
  if (!employeeId || !(await repo.isMember(projectId, employeeId))) {
    throw AppError.forbidden('You are not a member of that project, so you cannot add a task to it.');
  }
}

/** Project → Tasks: one piece of work inside a project, moved between the Board's fixed columns. "own" scope sees only the tasks of projects they are a member of. */
export const taskService = {
  async list(access: ResolvedAccess, query: TaskQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    return findOr404(id, accessService.require(access, keys.view));
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = taskCreateSchema.parse(body);
    if (!(await repo.projectExists(input.project_id))) throw invalid({ project_id: 'This project no longer exists. Choose another one.' });
    await checkCanCreateIn(actor.access, input.project_id);
    await checkAssignee(input.assignee_id);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'task', 'create', id, { title: input.title, project_id: input.project_id });
    projectChanged();
    return mustFind(id);
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(id, ctx);
    const input = taskUpdateSchema.parse(body);
    await checkAssignee(input.assignee_id);
    await repo.update(id, input);
    await audit(actor, 'task', 'update', id, { title: input.title });
    projectChanged();
    return mustFind(id);
  },

  /** The Board drags a task to another column: only its status changes, nothing else the task holds is touched or resent. */
  async updateStatus(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(id, ctx);
    const input = taskStatusSchema.parse(body);
    await repo.updateStatus(id, input.status);
    await audit(actor, 'task', 'move', id, { status: input.status });
    projectChanged();
    return mustFind(id);
  },

  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const task = await findOr404(id, ctx);
    const usage = await repo.usage(id);
    return { record_label: task.title, blocked: [], related: [{ key: 'subtasks', label: 'Subtasks', count: usage.subtaskCount }] };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const task = await findOr404(id, ctx);
    await repo.remove(id);
    await audit(actor, 'task', 'delete', id, { title: task.title });
    projectChanged();
    return { id };
  },

  // --- Subtasks (part of editing a task) ---

  async listSubtasks(access: ResolvedAccess, taskId: number) {
    await findOr404(taskId, accessService.require(access, keys.view));
    return repo.listSubtasks(taskId);
  },

  async addSubtask(actor: Actor, taskId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(taskId, ctx);
    const input = subtaskCreateSchema.parse(body);
    const id = await repo.createSubtask(taskId, input.title);
    await audit(actor, 'subtask', 'create', id, { task_id: taskId });
    projectChanged();
    return repo.listSubtasks(taskId);
  },

  async updateSubtask(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const subtask = await findSubtaskOr404(id);
    const input = subtaskUpdateSchema.parse(body);
    await repo.updateSubtask(id, input);
    await audit(actor, 'subtask', 'update', id, { task_id: subtask.task_id });
    projectChanged();
    return repo.listSubtasks(subtask.task_id);
  },

  async removeSubtask(actor: Actor, id: number) {
    accessService.require(actor.access, keys.edit);
    const subtask = await findSubtaskOr404(id);
    await repo.removeSubtask(id);
    await audit(actor, 'subtask', 'delete', id, { task_id: subtask.task_id });
    projectChanged();
    return repo.listSubtasks(subtask.task_id);
  },
};
