import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { timesheetRepository as repo } from '../../repositories/project/project.timesheet.repository.js';
import { taskRepository } from '../../repositories/project/project.task.repository.js';
import { timesheetCreateSchema, timesheetUpdateSchema, type TimesheetQuery } from '../../validators/project/project.timesheet.validator.js';
import type { ResolvedAccess, ScopeCtx } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assertCanCreateIn, audit, projectChanged } from './project.shared.js';

const keys = PERMISSION_KEYS.timesheet;

async function findOr404(id: number, ctx: ScopeCtx) {
  const timesheet = await repo.findById(id, ctx);
  if (!timesheet) throw AppError.notFound('This timesheet entry no longer exists, or is outside what you may view. Reload the list to see the current ones.');
  return timesheet;
}

/** No scope check: for returning a record right after the actor's own write, whose authorization was already checked. */
async function mustFind(id: number) {
  const timesheet = await repo.findById(id);
  if (!timesheet) throw AppError.notFound('This timesheet entry no longer exists.');
  return timesheet;
}

/** Project → Timesheets: hours an employee logged against a task. "own" always means the entries they logged themselves, in any project. */
export const timesheetService = {
  async list(access: ResolvedAccess, query: TimesheetQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    return findOr404(id, accessService.require(access, keys.view));
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const employeeId = actor.access.employeeId;
    if (!employeeId) throw AppError.forbidden('The Super Admin has no employee record, so there is nothing to log time against.');
    const input = timesheetCreateSchema.parse(body);
    const task = await taskRepository.findById(input.task_id);
    if (!task) throw invalid({ task_id: 'This task no longer exists. Choose another one.' });
    await assertCanCreateIn(actor.access, task.project_id, keys.create, 'a timesheet entry');
    const id = await repo.create(input, employeeId, actor.userId);
    await audit(actor, 'timesheet', 'create', id, { task_id: input.task_id, hours: input.hours });
    projectChanged();
    return mustFind(id);
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(id, ctx);
    const input = timesheetUpdateSchema.parse(body);
    await repo.update(id, input);
    await audit(actor, 'timesheet', 'update', id, { hours: input.hours });
    projectChanged();
    return mustFind(id);
  },

  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const timesheet = await findOr404(id, ctx);
    return { record_label: `${timesheet.task_title} — ${timesheet.date}`, blocked: [], related: [] };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const timesheet = await findOr404(id, ctx);
    await repo.remove(id);
    await audit(actor, 'timesheet', 'delete', id, { task_id: timesheet.task_id, hours: timesheet.hours });
    projectChanged();
    return { id };
  },
};
