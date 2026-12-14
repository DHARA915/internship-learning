import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { restrictedPeriodRepository as repo } from '../../repositories/leave/leave.restrictedPeriod.repository.js';
import { restrictedPeriodSchema, type RestrictedPeriodQuery } from '../../validators/leave/leave.configuration.validator.js';
import { audit, invalid, leaveChanged, type Actor } from './leave.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

const keys = PERMISSION_KEYS.restrictedPeriod;

async function findOr404(id: number) {
  const period = await repo.findById(id);
  if (!period) throw AppError.notFound('Restricted leave period not found');
  return period;
}

async function parse(body: unknown) {
  const input = restrictedPeriodSchema.parse(body);
  const [departments, positions, leaveTypes] = await Promise.all([
    repo.missing('departments', input.department_ids), repo.missing('job_positions', input.job_position_ids), repo.missing('leave_types', input.allowed_leave_type_ids),
  ]);
  const errors: Record<string, string> = {};
  if (departments.length) errors.department_ids = 'Some chosen departments no longer exist';
  if (positions.length) errors.job_position_ids = 'Some chosen job positions no longer exist';
  if (leaveTypes.length) errors.allowed_leave_type_ids = 'Some chosen leave types no longer exist';
  if (Object.keys(errors).length) throw invalid(errors);
  return input;
}

/**
 * Leave → Restricted Leave Periods: dates when leave cannot be taken. It applies to an employee when their department is chosen (or none is)
 * and their job position is chosen (or none is); the allowed leave types (for example sick leave) can still be taken.
 */
export const restrictedPeriodService = {
  /** Lists restricted leave periods. */
  list(access: ResolvedAccess, filters: RestrictedPeriodQuery) {
    accessService.require(access, keys.view);
    return repo.list(filters);
  },

  /** One restricted leave period by id. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return findOr404(id);
  },

  /** Creates a restricted period (dates, scope, and which leave types stay allowed). */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const id = await repo.save(await parse(body), actor.userId);
    const period = await findOr404(id);
    await audit(actor, 'restricted_period', 'create', id, { title: period.title, start_date: period.start_date, end_date: period.end_date });
    leaveChanged();
    return period;
  },

  /** Updates a restricted period's dates, scope or allowed leave types. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    await repo.save(await parse(body), actor.userId, id);
    const period = await findOr404(id);
    await audit(actor, 'restricted_period', 'update', id, { title: period.title, start_date: period.start_date, end_date: period.end_date });
    leaveChanged();
    return period;
  },

  /** What deleting this restricted period would take with it: its scope and the leave types it still allowed. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, keys.delete);
    const period = await findOr404(id);
    return {
      record_label: period.title,
      blocked: [],
      related: [
        { key: 'departments', label: 'Departments', count: period.department_names.length, items: period.department_names.map((name) => ({ label: name })) },
        { key: 'job_positions', label: 'Job Positions', count: period.job_position_names.length, items: period.job_position_names.map((name) => ({ label: name })) },
        { key: 'allowed_leave_types', label: 'Allowed Leave Types', count: period.allowed_leave_type_names.length, items: period.allowed_leave_type_names.map((name) => ({ label: name })) },
      ],
    };
  },

  /** Deletes a restricted period. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const period = await findOr404(id);
    await repo.remove(id);
    await audit(actor, 'restricted_period', 'delete', id, { title: period.title });
    leaveChanged();
    return { id };
  },
};
