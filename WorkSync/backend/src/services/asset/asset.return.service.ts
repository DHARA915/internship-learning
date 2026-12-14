import { AppError } from '../../utils/AppError.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { assetRequestRepository as repo, type ReturnFacts } from '../../repositories/asset/asset.request.repository.js';
import { assetRejectSchema, type AssetReturnQuery } from '../../validators/asset/asset.request.validator.js';
import type { AssetReturnRow, ReturnCondition } from '../../types/asset/asset.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Actor } from '../shared/service.helpers.js';
import { assetsChanged, audit } from './asset.shared.js';

const keys = PERMISSION_KEYS.returnRequest;
const NOT_FOUND = 'Return not found';

/** What the unit becomes when the return is accepted: healthy or lightly damaged goes back in stock, heavy damage and loss do not. */
const ITEM_STATUS: Record<ReturnCondition, 'available' | 'damaged' | 'lost'> = { healthy: 'available', minor: 'available', major: 'damaged', lost: 'lost' };

const isOwn = (access: ResolvedAccess, facts: ReturnFacts) => !access.all && facts.employee_id === access.employeeId;

function toRow(facts: ReturnFacts, access: ResolvedAccess): AssetReturnRow {
  const { employee_id: _employeeId, ...rest } = facts;
  const mayDecide = facts.status === 'requested' && accessService.can(access, keys.approve) && !isOwn(access, facts) && accessService.mayActOn(access, facts.employee_id);
  return { ...rest, can: { approve: mayDecide, reject: mayDecide } };
}

async function findOr404(id: number): Promise<ReturnFacts> {
  const facts = await repo.findReturn(id);
  if (!facts) throw AppError.notFound(NOT_FOUND);
  return facts;
}

async function requireDecidable(actor: Actor, facts: ReturnFacts) {
  accessService.require(actor.access, keys.approve);
  if (isOwn(actor.access, facts)) throw AppError.forbidden('You cannot decide your own return. Another HR manager or the Admin does it.');
  await accessService.assertMayActOn(actor.access, [facts.employee_id], 'decide this return');
  if (facts.status !== 'requested') throw AppError.conflict(`This return is already ${facts.status === 'approved' ? 'accepted' : 'rejected'}. A decision is final.`);
}

/** Assets → Request and Allocation → Return Requests: everyone's returns; HR manager and Admin accept or reject, HR executive only looks. */
export const assetReturnService = {
  /** Lists every employee's return requests (narrowed to the viewer's own scope when not company-wide), with per-row `can` flags. */
  async list(access: ResolvedAccess, query: AssetReturnQuery) {
    accessService.require(access, keys.view);
    const { rows, total } = await repo.listReturns(query, access.all ? null : access.employeeId);
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toRow(row, access)), total, page: query.page, per_page: query.per_page };
  },

  /** One return request; hidden from the requester themselves. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    const facts = await findOr404(id);
    if (isOwn(access, facts)) throw AppError.notFound(NOT_FOUND);
    await accessService.preloadRanks([facts.employee_id]);
    return toRow(facts, access);
  },

  /** Accept: the unit is back with the company (available, damaged or lost by the condition) and the employee no longer holds it. */
  async approve(actor: Actor, id: number) {
    const facts = await findOr404(id);
    await requireDecidable(actor, facts);
    await repo.transaction(async (trx) => {
      const locked = await repo.lockReturn(id, trx);
      if (locked?.status !== 'requested') throw AppError.conflict('This return was just decided by someone else. Reload to see the result.');
      await repo.lockItem(locked.item_id, trx);
      await repo.setItemStatus(locked.item_id, ITEM_STATUS[locked.return_condition], trx);
      await repo.closeAllocation(locked.allocation_id, facts.return_date, trx);
      await repo.decideReturn(id, 'approved', actor.userId, null, trx);
    });
    await audit(actor, 'asset_return', 'approve', id, { employee_id: facts.employee_id, condition: facts.return_condition, serial: facts.serial_no });
    assetsChanged();
    return this.get(actor.access, id);
  },

  /** Reject with a reason: the unit stays with the employee, who may return it again. */
  async reject(actor: Actor, id: number, body: unknown) {
    const facts = await findOr404(id);
    await requireDecidable(actor, facts);
    const { reason } = assetRejectSchema.parse(body);
    await repo.transaction(async (trx) => {
      const locked = await repo.lockReturn(id, trx);
      if (locked?.status !== 'requested') throw AppError.conflict('This return was just decided by someone else. Reload to see the result.');
      await repo.decideReturn(id, 'rejected', actor.userId, reason, trx);
    });
    await audit(actor, 'asset_return', 'reject', id, { employee_id: facts.employee_id, reason });
    assetsChanged();
    return this.get(actor.access, id);
  },
};
