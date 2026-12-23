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
import { FINISHED_PROJECT_STATUSES, type Task } from '../../types/project/project.types.js';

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
async function checkAssignee(projectId: number, assigneeId: number | null, actorEmployeeId: number | null) {
  if (assigneeId === null) return;
  if (assigneeId === actorEmployeeId) {
    throw invalid({ assignee_id: 'Assign this task to one of the project\'s members, not yourself.' });
  }
  if (!(await projectRepository.employeesExist([assigneeId])).has(assigneeId)) {
    throw invalid({ assignee_id: 'This employee no longer exists or is inactive. Reload and choose again.' });
  }
  if (!(await projectRepository.isMember(projectId, assigneeId))) {
    throw invalid({ assignee_id: 'This person is not a member of the project, so the task cannot be assigned to them.' });
  }
}

/** A task is delegated work: the person it is assigned to does it, and never edits or deletes it, not even when they manage its project. */
const isAssignedTo = (access: ResolvedAccess, task: Task) => !access.all && task.assignee_id !== null && task.assignee_id === access.employeeId;

/** Changing what a task is (its fields, its steps, deleting it): its project's manager, unless the task is assigned to them. */
async function assertCanManage(access: ResolvedAccess, task: Task): Promise<void> {
  if (isAssignedTo(access, task)) {
    throw AppError.forbidden('This task is assigned to you, so you can\'t edit or delete it. You can change its status and tick its subtasks; ask an admin if the task itself needs changing.');
  }
  await assertIsManagerOf(access, task.project_id, 'this task');
}

/** Row flags: full edit/delete only for the task's own project manager, never for its assignee, who only moves its status. */
async function withCan(access: ResolvedAccess, task: Task): Promise<Task & { can: { edit: boolean; delete: boolean } }> {
  const manages = !isAssignedTo(access, task) && (await isManagerOf(access, task.project_id));
  return { ...task, can: { edit: manages, delete: manages } };
}

/**
 * Project → Tasks: one piece of work inside a project, moved between the Board's fixed columns. "My Tasks" (own) is assignee-scoped for every
 * role, HR included: a plain member only ever reaches tasks assigned to them, anywhere — they view it and move its status (the Board's drag, or "Move to ...")
 * through the separate `updateStatus`, never the full edit/delete. "Team Tasks" (team) is a project's own manager's view: every task of a
 * project they manage, whoever it is assigned to — only they fully create, edit or delete a task (see `assertCanManage`: not the ones
 * assigned to themselves).
 */
export const taskService = {
  async list(access: ResolvedAccess, query: TaskQuery) {
    const ctx = accessService.require(access, keys.view);
    // The Super Admin has one list with no tabs: everything.
    const { rows, total } = await repo.list(ctx, access.all ? { ...query, view: 'team' } : query);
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
    const projectStatus = await projectRepository.statusOf(input.project_id);
    if (!projectStatus) throw invalid({ project_id: 'This project no longer exists. Choose another one.' });
    await assertCanCreateIn(actor.access, input.project_id, keys.create, 'a task');
    await assertIsManagerOf(actor.access, input.project_id, 'this project');
    if (FINISHED_PROJECT_STATUSES.includes(projectStatus)) {
      throw invalid({ project_id: `This project is ${projectStatus}, so no new task can be added to it. Choose another project, or change its status to Ongoing first.` });
    }
    await checkAssignee(input.project_id, input.assignee_id, actor.access.employeeId);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'task', 'create', id, { title: input.title, project_id: input.project_id });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const task = await findOr404(id, ctx);
    await assertCanManage(actor.access, task);
    const input = taskUpdateSchema.parse(body);
    const dueDateProblem = pastDateProblem('due date', input.due_date, task.due_date);
    if (dueDateProblem) throw invalid({ due_date: dueDateProblem });
    await checkAssignee(task.project_id, input.assignee_id, actor.access.employeeId);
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
    await assertCanManage(access, task);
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
    await assertCanManage(actor.access, task);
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

  /** Adding or removing a subtask is changing the task, so it follows the same rule; its assignee only ticks them. */
  async addSubtask(actor: Actor, taskId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const task = await findOr404(taskId, ctx);
    await assertCanManage(actor.access, task);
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
    if (input.title !== undefined) await assertCanManage(actor.access, task);
    await repo.updateSubtask(id, input);
    await audit(actor, 'subtask', 'update', id, { task_id: subtask.task_id });
    projectChanged();
    return repo.listSubtasks(subtask.task_id);
  },

  async removeSubtask(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.edit);
    const subtask = await findSubtaskOr404(id);
    const task = await findOr404(subtask.task_id, ctx);
    await assertCanManage(actor.access, task);
    await repo.removeSubtask(id);
    await audit(actor, 'subtask', 'delete', id, { task_id: subtask.task_id });
    projectChanged();
    return repo.listSubtasks(subtask.task_id);
  },
};
