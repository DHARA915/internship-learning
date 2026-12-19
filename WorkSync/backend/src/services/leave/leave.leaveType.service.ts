import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { leaveTypeRepository as repo } from '../../repositories/leave/leave.leaveType.repository.js';
import { leaveTypeSchema, type LeaveTypeQuery } from '../../validators/leave/leave.configuration.validator.js';
import { audit, invalid, leaveChanged, type Actor } from './leave.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

const keys = PERMISSION_KEYS.leaveType;

async function findOr404(id: number) {
  const leaveType = await repo.findById(id);
  if (!leaveType) throw AppError.notFound('Leave type not found');
  return leaveType;
}

/** Leave → Leave Types. A type stays in the list when archived (so past leave keeps its name) but cannot be chosen for new leave. */
export const leaveTypeService = {
  /** Lists leave types, archived ones included. */
  list(access: ResolvedAccess, filters: LeaveTypeQuery) {
    accessService.require(access, keys.view);
    return repo.list(filters);
  },

  /** One leave type by id. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return findOr404(id);
  },

  /** Creates a leave type (yearly limit, carry forward, eligibility and attachment rules); the name must be unique. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = leaveTypeSchema.parse(body);
    if (await repo.nameTaken(input.name)) throw invalid({ name: 'A leave type with this name already exists' });
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'leave_type', 'create', id, { name: input.name });
    leaveChanged();
    return findOr404(id);
  },

  /** Updates a leave type's rules. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    const input = leaveTypeSchema.parse(body);
    if (await repo.nameTaken(input.name, id)) throw invalid({ name: 'A leave type with this name already exists' });
    await repo.update(id, input, actor.userId);
    await audit(actor, 'leave_type', 'update', id, { name: input.name });
    leaveChanged();
    return findOr404(id);
  },

  /** Archive or restore: needs the edit permission (the type is kept, only hidden from new leave). */
  async setActive(actor: Actor, id: number, isActive: boolean) {
    accessService.require(actor.access, keys.edit);
    const leaveType = await findOr404(id);
    await repo.setActive(id, isActive, actor.userId);
    await audit(actor, 'leave_type', isActive ? 'restore' : 'archive', id, { name: leaveType.name });
    leaveChanged();
    return findOr404(id);
  },

  /** What deleting this type would take with it, for the delete-confirmation dialog: restricted periods that still allow it. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, keys.delete);
    const leaveType = await findOr404(id);
    const periods = await repo.restrictedPeriodTitles(id);
    return {
      record_label: leaveType.name,
      blocked: [],
      related: [{ key: 'restricted_periods', label: 'Restricted Periods', count: periods.length, items: periods.map((title) => ({ label: title })) }],
    };
  },

  /** Deletes a leave type; refused (409) while any balance or request uses it (archive instead). */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const leaveType = await findOr404(id);
    // A type with balances or requests keeps their history: say what uses it, and point to archiving instead.
    const usage = await repo.usage(id);
    if (usage.balances || usage.requests) {
      const parts = [usage.balances && `${usage.balances} employee ${usage.balances === 1 ? 'balance' : 'balances'}`, usage.requests && `${usage.requests} leave ${usage.requests === 1 ? 'request' : 'requests'}`].filter(Boolean);
      throw AppError.conflict(`${leaveType.name} is already in use (${parts.join(' and ')}), so it can't be deleted. Make it inactive instead: nobody can choose it for new leave and the history stays.`);
    }
    await repo.remove(id);
    await audit(actor, 'leave_type', 'delete', id, { name: leaveType.name });
    leaveChanged();
    return { id };
  },
};
