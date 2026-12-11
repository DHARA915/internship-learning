import { AppError } from '../../utils/AppError.js';
import { companyToday } from '../../utils/companyTime.js';
import { discardUpload } from '../../utils/removeUpload.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { assetRequestRepository as repo, type RequestFacts } from '../../repositories/asset/asset.request.repository.js';
import { assetApproveSchema, assetRejectSchema, type AssetRequestQuery } from '../../validators/asset/asset.request.validator.js';
import type { AssetRequestRow } from '../../types/asset/asset.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assetsChanged, audit, imageUrl, type ImageForm } from './asset.shared.js';

const keys = PERMISSION_KEYS.assetRequest;
const NOT_FOUND = 'Asset request not found';

function parse<T>(schema: { parse: (body: unknown) => T }, data: unknown): T {
  let body = data;
  if (typeof data === 'string') {
    try { body = JSON.parse(data); } catch { throw AppError.badRequest('Invalid form data'); }
  }
  return schema.parse(body);
}

/** Nobody decides their own request (only the Super Admin, who has no employee record, is outside this). */
const isOwn = (access: ResolvedAccess, facts: RequestFacts) => !access.all && facts.employee_id === access.employeeId;

function toRow(facts: RequestFacts, access: ResolvedAccess): AssetRequestRow {
  const { employee_id: _employeeId, return: _return, ...rest } = facts;
  const mayDecide = facts.status === 'requested' && accessService.can(access, keys.approve) && !isOwn(access, facts) && accessService.mayActOn(access, facts.employee_id);
  return { ...rest, can: { approve: mayDecide, reject: mayDecide } };
}

async function findOr404(id: number): Promise<RequestFacts> {
  const request = await repo.findRequest(id);
  if (!request) throw AppError.notFound(NOT_FOUND);
  return request;
}

/** The checks before deciding: the person may decide for this employee, and the request is still waiting. */
async function requireDecidable(actor: Actor, facts: RequestFacts) {
  accessService.require(actor.access, keys.approve);
  if (isOwn(actor.access, facts)) throw AppError.forbidden('You cannot decide your own request. Another HR manager or the Admin does it.');
  await accessService.assertMayActOn(actor.access, [facts.employee_id], 'decide this request');
  if (facts.status !== 'requested') throw AppError.conflict(`This request is already ${facts.status === 'approved' ? 'confirmed' : 'rejected'}. A decision is final.`);
}

/** Assets → Request and Allocation → Asset Requests: everyone's requests; HR manager and Admin give a unit or reject, HR executive only looks. */
export const assetRequestService = {
  async list(access: ResolvedAccess, query: AssetRequestQuery) {
    accessService.require(access, keys.view);
    const { rows, total } = await repo.listRequests(query, access.all ? null : access.employeeId);
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toRow(row, access)), total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    const facts = await findOr404(id);
    if (isOwn(access, facts)) throw AppError.notFound(NOT_FOUND);
    await accessService.preloadRanks([facts.employee_id]);
    return toRow(facts, access);
  },

  /** For the approve dialog: every asset with its available count, and the available units of one asset. */
  async choices(access: ResolvedAccess) {
    accessService.require(access, keys.approve);
    return { data: await repo.assetChoices() };
  },
  async availableItems(access: ResolvedAccess, assetId: number) {
    accessService.require(access, keys.approve);
    return { data: await repo.availableItems(assetId) };
  },

  /** Give a unit: the request becomes Confirmed and the unit is with the employee, all under one lock so two people cannot give the same unit. */
  async approve(actor: Actor, id: number, { data, file }: ImageForm) {
    try {
      const facts = await findOr404(id);
      await requireDecidable(actor, facts);
      const input = parse(assetApproveSchema, data);
      await repo.transaction(async (trx) => {
        const locked = await repo.lockRequest(id, trx);
        if (locked?.status !== 'requested') throw AppError.conflict('This request was just decided by someone else. Reload to see the result.');
        const item = await repo.lockItem(input.asset_item_id, trx);
        if (!item || item.asset_id !== input.asset_id) throw invalid({ asset_item_id: 'This item does not belong to the chosen asset. Choose an item from the list.' });
        if (item.status !== 'available') throw AppError.conflict(`${item.serial_no} is no longer available (it is ${item.status}). Choose another item.`);
        await repo.createAllocation({
          request_id: id, asset_item_id: item.id, employee_id: facts.employee_id, assigned_at: companyToday(), assigned_by: actor.userId,
          image_url: file ? imageUrl(file) : null, image_name: file ? file.originalname.slice(0, 255) : null,
        }, trx);
        await repo.setItemStatus(item.id, 'allocated', trx);
        await repo.decideRequest(id, 'approved', actor.userId, null, trx);
      });
      await audit(actor, 'asset_request', 'approve', id, { employee_id: facts.employee_id, asset_id: input.asset_id, item_id: input.asset_item_id });
      assetsChanged();
      return this.get(actor.access, id);
    } catch (error) {
      if (file) discardUpload(file);
      throw error;
    }
  },

  async reject(actor: Actor, id: number, body: unknown) {
    const facts = await findOr404(id);
    await requireDecidable(actor, facts);
    const { reason } = assetRejectSchema.parse(body);
    await repo.transaction(async (trx) => {
      const locked = await repo.lockRequest(id, trx);
      if (locked?.status !== 'requested') throw AppError.conflict('This request was just decided by someone else. Reload to see the result.');
      await repo.decideRequest(id, 'rejected', actor.userId, reason, trx);
    });
    await audit(actor, 'asset_request', 'reject', id, { employee_id: facts.employee_id, reason });
    assetsChanged();
    return this.get(actor.access, id);
  },
};
