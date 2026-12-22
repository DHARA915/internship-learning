import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { pastDateProblem } from '../../utils/dateRules.js';
import { accessService } from '../access/access.service.js';
import { taskRepository as repo } from '../../repositories/project/project.task.repository.js';
import { projectRepository } from '../../repositories/project/project.project.repository.js';
import { subtaskCreateSchema, subtaskUpdateSchema, taskCreateSchema, taskStatusSchema, taskUpdateSchema, type TaskQuery } from '../../validators/project/project.task.validator.js';
import type { ResolvedAccess, ScopeCtx } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assertCanCreateIn, assertIsManagerOf, audit, isManagerOf, projectChanged } from './project.shared.js';
import type { Task } from '../../types/project/project.types.js';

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

/**
 * The chosen assignee must be one of that project's own members (manager or plain), not just any employee company-wide, and never the
 * actor themselves: a task is delegated to someone else, so its own manager cannot assign it to themselves.
 */
async function checkAssignee(projectId: number, assigneeId: number | null, actorEmployeeId: number | null, currentAssigneeId: number | null = null) {
  if (assigneeId === null) return;
  // Keeping the task with its current assignee is not "assigning it to yourself": an assignee editing their own task leaves it as it is.
  if (assigneeId === actorEmployeeId && assigneeId !== currentAssigneeId) {
    throw invalid({ assignee_id: 'Assign this task to one of the project\'s members, not yourself.' });
  }
  if (!(await projectRepository.employeesExist([assigneeId])).has(assigneeId)) {
    throw invalid({ assignee_id: 'This employee no longer exists or is inactive. Reload and choose again.' });
  }
  if (!(await projectRepository.isMember(projectId, assigneeId))) {
    throw invalid({ assignee_id: 'This person is not a member of the project, so the task cannot be assigned to them.' });
  }
}

/**
 * Who may fully edit or delete a task: its project's manager, or its own assignee when they hold a manager-type role (one that may create
 * tasks: reporting manager, HR executive, HR manager). A plain employee assigned a task only moves its status.
 */
async function mayManage(access: ResolvedAccess, task: Task): Promise<boolean> {
  if (await isManagerOf(access, task.project_id)) return true;
  return task.assignee_id !== null && task.assignee_id === access.employeeId && accessService.can(access, keys.create);
}

async function assertMayManage(access: ResolvedAccess, task: Task, noun: string): Promise<void> {
  if (!(await mayManage(access, task))) throw AppError.forbidden(`Only ${noun}'s manager or its assignee can do that.`);
}

/** Row flags: full edit/delete for the task's project manager or its own (manager-type) assignee; every project member may still move its status. */
async function withCan(access: ResolvedAccess, task: Task): Promise<Task & { can: { edit: boolean; delete: boolean } }> {
  const manage = await mayManage(access, task);
  return { ...task, can: { edit: manage, delete: manage } };
}

/**
 * Project → Tasks: one piece of work inside a project, moved between the Board's fixed columns. "My Tasks" (own) is assignee-scoped: a
 * plain member only ever reaches tasks assigned to them, anywhere — they view it and move its status (the Board's drag, or "Move to ...")
 * through the separate `updateStatus`, never the full edit/delete. "Team Tasks" (team) is a project's own manager's view: every task of a
 * project they manage, whoever it is assigned to. Only a project's manager creates a task; it is fully edited or deleted by that manager or by its own
 * assignee when they hold a manager-type role (see `mayManage`).
 */
export const taskService = {
  async list(access: ResolvedAccess, query: TaskQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    const data = await Promise.all(rows.map((row) => withCan(access, row)));
    return { data, total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    const task = await findOr404(id, accessService.require(access, keys.view));
    return withCan(access, task);
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = taskCreateSchema.parse(body);
    const dueDateProblem = pastDateProblem('due date', input.due_date);
    if (dueDateProblem) throw invalid({ due_date: dueDateProblem });
    if (!(await projectRepository.exists(input.project_id))) throw invalid({ project_id: 'This project no longer exists. Choose another one.' });
    await assertCanCreateIn(actor.access, input.project_id, keys.create, 'a task');
    await assertIsManagerOf(actor.access, input.project_id, 'this project');
    await checkAssignee(input.project_id, input.assignee_id, actor.access.employeeId);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'task', 'create', id, { title: input.title, project_id: input.project_id });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const task = await findOr404(id, ctx);
    await assertMayManage(actor.access, task, 'this task');
    const input = taskUpdateSchema.parse(body);
    const dueDateProblem = pastDateProblem('due date', input.due_date, task.due_date);
    if (dueDateProblem) throw invalid({ due_date: dueDateProblem });
    await checkAssignee(task.project_id, input.assignee_id, actor.access.employeeId, task.assignee_id);
    await repo.update(id, input);
    await audit(actor, 'task', 'update', id, { title: input.title });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  /**
   * The Board drags a task to another column, or the table's own status dropdown: only its status changes, nothing else the task holds is
   * touched or resent. Standard practice: the task's own manager edits its fields, but moving its status is the assignee's job — so this is
   * open only to the task's own assignee (an unassigned task, reachable only on the Team tab, falls to its project's manager instead), the
   * Super Admin always excepted. Moving to Done is refused while any of the task's subtasks is still unchecked.
   */
  async updateStatus(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const task = await findOr404(id, ctx);
    const employeeId = actor.access.employeeId;
    const isAssignee = task.assignee_id !== null && task.assignee_id === employeeId;
    const canMove = actor.access.all || isAssignee || (task.assignee_id === null && (await isManagerOf(actor.access, task.project_id)));
    if (!canMove) throw AppError.forbidden('Only this task\'s own assignee can change its status.');
    const input = taskStatusSchema.parse(body);
    if (input.status === 'done' && (await repo.incompleteSubtaskCount(id)) > 0) {
      throw invalid({ status: 'Finish every subtask before moving this task to Done.' });
    }
    await repo.updateStatus(id, input.status);
    await audit(actor, 'task', 'move', id, { status: input.status });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const task = await findOr404(id, ctx);
    await assertMayManage(access, task, 'this task');
    const usage = await repo.usage(id);
    return {
      record_label: task.title, blocked: [],
      related: [
        { key: 'subtasks', label: 'Subtasks', count: usage.subtaskCount },
        { key: 'timesheets', label: 'Timesheet entries', count: usage.timesheetCount },
      ],
    };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const task = await findOr404(id, ctx);
    await assertMayManage(actor.access, task, 'this task');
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

  /** Adding or removing a subtask needs the task's own project manager; any project member reaching the task may still toggle one. */
  async addSubtask(actor: Actor, taskId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const task = await findOr404(taskId, ctx);
    await assertMayManage(actor.access, task, 'this task');
    const input = subtaskCreateSchema.parse(body);
    const id = await repo.createSubtask(taskId, input.title);
    await audit(actor, 'subtask', 'create', id, { task_id: taskId });
    projectChanged();
    return repo.listSubtasks(taskId);
  },

  /**
   * Ticking a step done or not is the task's own assignee's job (an unassigned task falls to its project's manager instead), the Super
   * Admin always excepted; renaming a step is a structural change, reserved for the task's own manager like adding or removing one.
   */
  async updateSubtask(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const subtask = await findSubtaskOr404(id);
    const task = await findOr404(subtask.task_id, ctx);
    const input = subtaskUpdateSchema.parse(body);
    const employeeId = actor.access.employeeId;
    if (input.is_done !== undefined) {
      const isAssignee = task.assignee_id !== null && task.assignee_id === employeeId;
      const canToggle = actor.access.all || isAssignee || (task.assignee_id === null && (await isManagerOf(actor.access, task.project_id)));
      if (!canToggle) throw AppError.forbidden('Only this task\'s own assignee can check or uncheck its subtasks.');
    }
    if (input.title !== undefined) await assertMayManage(actor.access, task, 'this task');
    await repo.updateSubtask(id, input);
    await audit(actor, 'subtask', 'update', id, { task_id: subtask.task_id });
    projectChanged();
    return repo.listSubtasks(subtask.task_id);
  },

  async removeSubtask(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.edit);
    const subtask = await findSubtaskOr404(id);
    const task = await findOr404(subtask.task_id, ctx);
    await assertMayManage(actor.access, task, 'this task');
    await repo.removeSubtask(id);
    await audit(actor, 'subtask', 'delete', id, { task_id: subtask.task_id });
    projectChanged();
    return repo.listSubtasks(subtask.task_id);
  },
};
