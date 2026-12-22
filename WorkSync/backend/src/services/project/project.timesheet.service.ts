import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { timesheetRepository as repo } from '../../repositories/project/project.timesheet.repository.js';
import { taskRepository } from '../../repositories/project/project.task.repository.js';
import { timesheetCreateSchema, timesheetUpdateSchema, type TimesheetQuery } from '../../validators/project/project.timesheet.validator.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Timesheet } from '../../types/project/project.types.js';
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

/** Only the entry's own employee may change or remove it — a manager's wider view into their project is read only. */
function assertIsOwnEntry(actor: Actor, timesheet: Timesheet) {
  if (actor.access.all) return;
  if (timesheet.employee_id !== actor.access.employeeId) throw AppError.forbidden('Only the person who logged this entry can change or delete it.');
}

/** Row flags: edit/delete only for the entry's own employee. */
function withCan(actor: Actor, timesheet: Timesheet): Timesheet & { can: { edit: boolean; delete: boolean } } {
  const mine = actor.access.all || timesheet.employee_id === actor.access.employeeId;
  return { ...timesheet, can: { edit: mine, delete: mine } };
}

/**
 * Project → Timesheets: hours an employee logged against a task. "own" tab always means the entries they logged themselves, in any
 * project, whatever their role (HR included). A project's manager additionally gets a "Team" tab: every entry logged in a project they
 * manage (HR: the whole company), read only — they correct or remove only their own entries, never a team member's.
 */
export const timesheetService = {
  async list(actor: Actor, query: TimesheetQuery) {
    const ctx = accessService.require(actor.access, keys.view);
    // The Super Admin has one list with no tabs: everything.
    const { rows, total } = await repo.list(ctx, actor.access.all ? { ...query, view: 'team' } : query);
    return { data: rows.map((row) => withCan(actor, row)), total, page: query.page, per_page: query.per_page };
  },

  async get(actor: Actor, id: number) {
    const timesheet = await findOr404(id, accessService.require(actor.access, keys.view));
    return withCan(actor, timesheet);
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
    return withCan(actor, await mustFind(id));
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const timesheet = await findOr404(id, ctx);
    assertIsOwnEntry(actor, timesheet);
    const input = timesheetUpdateSchema.parse(body);
    await repo.update(id, input);
    await audit(actor, 'timesheet', 'update', id, { hours: input.hours });
    projectChanged();
    return withCan(actor, await mustFind(id));
  },

  async usage(actor: Actor, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(actor.access, keys.delete);
    const timesheet = await findOr404(id, ctx);
    assertIsOwnEntry(actor, timesheet);
    return { record_label: `${timesheet.task_title} — ${timesheet.date}`, blocked: [], related: [] };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const timesheet = await findOr404(id, ctx);
    assertIsOwnEntry(actor, timesheet);
    await repo.remove(id);
    await audit(actor, 'timesheet', 'delete', id, { task_id: timesheet.task_id, hours: timesheet.hours });
    projectChanged();
    return { id };
  },
};
