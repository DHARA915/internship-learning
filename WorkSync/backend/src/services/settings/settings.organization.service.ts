import { orgKey } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { organizationRepository as repo, orgLabel } from '../../repositories/settings/settings.organization.repository.js';
import { ORG_SCHEMAS, type OrgQuery, type OrgType } from '../../validators/settings/settings.organization.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const audit = (actor: Actor, type: OrgType, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `organization.${type}.${what}`, targetType: type, targetId, ip: actor.ip ?? null, details });

/** Validates the body for its list, and checks references the database can't (an active manager). */
async function parse(type: OrgType, body: unknown) {
  const input = ORG_SCHEMAS[type].parse(body) as Record<string, unknown>;
  if (type === 'departments' && input.manager_id && !(await repo.activeEmployeeExists(input.manager_id as number))) {
    throw AppError.unprocessable('Please correct the highlighted fields', { manager_id: 'Choose an active employee' });
  }
  return input;
}

/** Writes a row; the headquarters flag moves to this company. */
async function save(type: OrgType, input: Record<string, unknown>, id?: number) {
  return repo.transaction(async (trx) => {
    if (type === 'companies' && input.is_hq) await repo.clearHq(id ?? null, trx);
    if (id === undefined) return repo.create(type, input, trx);
    if (!(await repo.update(type, id, input, trx))) throw AppError.notFound(`${orgLabel(type)} not found`);
    return id;
  });
}

/** Settings → Organization: companies, departments, job positions and job roles. */
export const organizationService = {
  /** Lists rows of the given organization type, filtered and paged. */
  list(access: ResolvedAccess, type: OrgType, queryBuilder: OrgQuery) {
    accessService.require(access, orgKey(type, 'view'));
    return repo.list(type, queryBuilder);
  },

  /** Validates and creates a row, moving the headquarters flag to it if it is the new HQ company; audited. */
  async create(actor: Actor, type: OrgType, body: unknown) {
    accessService.require(actor.access, orgKey(type, 'create'));
    const input = await parse(type, body);
    const id = await save(type, input);
    await audit(actor, type, 'created', id, { name: input.name });
    return repo.findById(type, id);
  },

  /** Validates and updates a row; audited with the name before and after. */
  async update(actor: Actor, type: OrgType, id: number, body: unknown) {
    accessService.require(actor.access, orgKey(type, 'edit'));
    const before = await repo.findById(type, id);
    if (!before) throw AppError.notFound(`${orgLabel(type)} not found`);
    const input = await parse(type, body);
    await save(type, input, id);
    await audit(actor, type, 'updated', id, { before: before.name, after: input.name });
    return repo.findById(type, id);
  },

  /**
   * What deleting these rows would affect, for the delete-confirmation dialog: what still references them blocks the
   * delete (shown with a hint to move or remove it first); for departments and job positions, holidays, policies and
   * restricted periods that still name them in their audience are only removed from those lists, not blocked.
   */
  async usage(access: ResolvedAccess, type: OrgType, ids: number[]): Promise<DeleteUsage> {
    accessService.require(access, orgKey(type, 'delete'));
    const rows = await repo.findNames(type, ids);
    if (rows.length !== ids.length) throw AppError.notFound(`${orgLabel(type)} not found`);
    const [blocked, audience] = await Promise.all([repo.blockedCounts(type, ids), repo.audienceUsage(type, ids)]);
    return {
      record_label: rows.length > 1 ? `${rows.length} ${type.replace('-', ' ')}` : rows[0]!.name,
      blocked,
      related: (type === 'departments' || type === 'job-positions') ? [
        { key: 'holidays', label: 'Holidays', count: audience.holidays.length, items: audience.holidays.map((name) => ({ label: name })) },
        { key: 'policies', label: 'Policies', count: audience.policies.length, items: audience.policies.map((title) => ({ label: title })) },
        { key: 'restricted_periods', label: 'Restricted Periods', count: audience.restrictedPeriods.length, items: audience.restrictedPeriods.map((title) => ({ label: title })) },
      ] : [],
      blocked_hint: 'Move or remove them first, then delete.',
    };
  },

  /** Deletes rows that nothing uses; if any is still used, nothing is deleted and the message says where. */
  async remove(actor: Actor, type: OrgType, ids: number[]) {
    accessService.require(actor.access, orgKey(type, 'delete'));
    const rows = await repo.findNames(type, ids);
    if (rows.length !== ids.length) throw AppError.notFound(`${orgLabel(type)} not found`);
    const used = await repo.usage(type, ids);
    if (used.size) {
      const lines = rows.filter((row) => used.has(row.id)).map((row) => `"${row.name}" is used by ${list(used.get(row.id)!)}`);
      throw AppError.conflict(`${lines.join('. ')}. Move or remove them first, then delete.`);
    }
    const deleted = await repo.remove(type, ids);
    await audit(actor, type, 'deleted', ids.length === 1 ? ids[0]! : null, { names: rows.map((row) => row.name) });
    return { deleted };
  },
};
