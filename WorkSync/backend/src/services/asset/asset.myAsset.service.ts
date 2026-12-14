import { AppError } from '../../utils/AppError.js';
import { discardUpload, removeUpload } from '../../utils/removeUpload.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { assetRequestRepository as repo, type RequestFacts } from '../../repositories/asset/asset.request.repository.js';
import { assetRequestFormSchema, assetReturnFormSchema, type MyAssetQuery } from '../../validators/asset/asset.request.validator.js';
import type { MyAsset } from '../../types/asset/asset.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assetsChanged, audit, imageUrl, parseFormData, type ImageForm } from './asset.shared.js';

const keys = PERMISSION_KEYS.myAsset;
const NOT_FOUND = 'Asset request not found';
/** The signed-in employee. Assets are always asked for in one's own name. */
function ownerOf(access: ResolvedAccess): number {
  if (access.employeeId === null) throw AppError.forbidden('Only an employee can ask for an asset');
  return access.employeeId;
}

/** Which actions the page may offer on a row; every one is checked again when it is used. */
export function toMyAsset(facts: RequestFacts, access: ResolvedAccess): MyAsset {
  const { employee: _employee, employee_id: _employeeId, available: _available, ...request } = facts;
  const can = (key: string) => accessService.can(access, key);
  const waiting = facts.status === 'requested';
  const holding = facts.status === 'approved' && !!facts.allocation && !facts.allocation.returned_at;
  const returnWaiting = facts.return?.status === 'requested';
  return {
    ...request,
    can: {
      edit: waiting && can(keys.edit), delete: waiting && can(keys.delete),
      return: holding && (!facts.return || facts.return.status === 'rejected') && can(keys.create),
      edit_return: holding && returnWaiting && can(keys.edit), delete_return: holding && returnWaiting && can(keys.delete),
    },
  };
}

async function findOwn(access: ResolvedAccess, id: number): Promise<RequestFacts> {
  const request = await repo.findRequest(id);
  if (!request || request.employee_id !== access.employeeId) throw AppError.notFound(NOT_FOUND);
  return request;
}

/** The category can be asked for: it exists and still has an available unit to give. */
async function requireAskable(categoryId: number) {
  const choices = await repo.askableCategories();
  if (!choices.some((choice) => choice.id === categoryId)) throw invalid({ category_id: 'No item of this category is available right now. Choose another category or ask again later.' });
}

/** Assets → Request and Allocation → My Assets: the employee's own requests, the unit they were given and the returns they make. */
export const myAssetService = {
  /** Lists the signed-in employee's own requests; empty for a user with no employee record (e.g. the Super Admin). */
  async list(access: ResolvedAccess, query: MyAssetQuery) {
    accessService.require(access, keys.view);
    if (access.employeeId === null) return { data: [], total: 0, page: query.page, per_page: query.per_page };
    const { rows, total } = await repo.listMine(access.employeeId, query);
    return { data: rows.map((row) => toMyAsset(row, access)), total, page: query.page, per_page: query.per_page };
  },

  /** One of the employee's own requests. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return toMyAsset(await findOwn(access, id), access);
  },

  /** The categories that can be asked for now (those with an available item). */
  async choices(access: ResolvedAccess) {
    accessService.require(access, keys.create);
    return { data: await repo.askableCategories() };
  },

  /** Asks for a category of asset (never a specific asset); refused if the employee already has a waiting request for that category. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const employeeId = ownerOf(actor.access);
    const input = parseFormData(assetRequestFormSchema, body);
    await requireAskable(input.category_id);
    if (await repo.hasOpenRequest(employeeId, input.category_id)) throw invalid({ category_id: 'You already have a waiting request for this category. Edit that one instead.' });
    const id = await repo.createRequest(employeeId, input.category_id, input.description);
    await audit(actor, 'my_asset', 'create', id, { category_id: input.category_id });
    assetsChanged();
    return this.get(actor.access, id);
  },

  /** Change a waiting request. Once HR has decided it, it is final. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const before = await findOwn(actor.access, id);
    if (before.status !== 'requested') throw AppError.conflict('Only a request that is still waiting can be changed. Once it is decided it is final: ask again if needed.');
    const input = parseFormData(assetRequestFormSchema, body);
    if (input.category_id !== before.category_id) await requireAskable(input.category_id);
    if (await repo.hasOpenRequest(before.employee_id, input.category_id, id)) throw invalid({ category_id: 'You already have a waiting request for this category.' });
    await repo.transaction(async (trx) => {
      const locked = await repo.lockRequest(id, trx);
      if (locked?.status !== 'requested') throw AppError.conflict('This request was just decided. Reload to see the result.');
      await repo.changeRequest(id, input.category_id, input.description, trx);
    });
    await audit(actor, 'my_asset', 'update', id, { category_id: input.category_id });
    assetsChanged();
    return this.get(actor.access, id);
  },

  /** Withdraw a waiting request. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const before = await findOwn(actor.access, id);
    if (before.status !== 'requested') throw AppError.conflict(`This request is already ${before.status === 'approved' ? 'confirmed' : 'rejected'}, so it can't be deleted. A decided request stays on record.`);
    const removed = await repo.transaction(async (trx) => {
      const locked = await repo.lockRequest(id, trx);
      if (locked?.status !== 'requested') return false;
      await repo.deleteRequest(id, trx);
      return true;
    });
    if (!removed) throw AppError.conflict('This request was just decided, so it can\'t be deleted. Reload to see the result.');
    await audit(actor, 'my_asset', 'delete', id, { category_id: before.category_id });
    assetsChanged();
    return { id };
  },

  /** Return the unit received: the condition, the date and an optional photo. HR then accepts or rejects it. */
  async createReturn(actor: Actor, id: number, { data, file }: ImageForm) {
    try {
      accessService.require(actor.access, keys.create);
      const before = await findOwn(actor.access, id);
      const allocation = await repo.openAllocation(id);
      if (before.status !== 'approved' || !allocation) throw AppError.conflict('There is no asset with you to return for this request.');
      const input = parseFormData(assetReturnFormSchema, data);
      if (input.return_date < allocation.assigned_at) throw invalid({ return_date: `The return date cannot be before the day it was given (${allocation.assigned_at})` });
      if (await repo.hasOpenReturn(allocation.id)) throw AppError.conflict('A return for this asset is already waiting for HR. Edit or delete it instead.');
      const returnId = await repo.createReturn({
        allocation_id: allocation.id, return_condition: input.return_condition, return_date: input.return_date, note: input.note,
        image_url: file ? imageUrl(file) : null, image_name: file ? file.originalname.slice(0, 255) : null,
      });
      await audit(actor, 'my_asset', 'return', returnId, { request_id: id, condition: input.return_condition });
      assetsChanged();
      return this.get(actor.access, id);
    } catch (error) {
      if (file) discardUpload(file);
      throw error;
    }
  },

  /** Change a return HR has not decided yet. */
  async updateReturn(actor: Actor, id: number, { data, file }: ImageForm) {
    try {
      accessService.require(actor.access, keys.edit);
      const before = await findOwn(actor.access, id);
      const waiting = before.return;
      if (!waiting || waiting.status !== 'requested') throw AppError.conflict('There is no waiting return to change. Once HR decides a return it is final.');
      const input = parseFormData(assetReturnFormSchema, data);
      if (before.allocation && input.return_date < before.allocation.assigned_at) throw invalid({ return_date: `The return date cannot be before the day it was given (${before.allocation.assigned_at})` });
      const image = file ? { url: imageUrl(file), name: file.originalname.slice(0, 255) } : input.remove_image ? null : undefined;
      await repo.transaction(async (trx) => {
        const locked = await repo.lockReturn(waiting.id, trx);
        if (locked?.status !== 'requested') throw AppError.conflict('This return was just decided. Reload to see the result.');
        await repo.changeReturn(waiting.id, { return_condition: input.return_condition, return_date: input.return_date, note: input.note }, image, trx);
      });
      if (image !== undefined) removeUpload(waiting.image_url);
      await audit(actor, 'my_asset', 'update_return', waiting.id, { request_id: id, condition: input.return_condition });
      assetsChanged();
      return this.get(actor.access, id);
    } catch (error) {
      if (file) discardUpload(file);
      throw error;
    }
  },

  /** Take back a return HR has not decided yet (the asset stays with the employee). */
  async removeReturn(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const before = await findOwn(actor.access, id);
    const waiting = before.return;
    if (!waiting || waiting.status !== 'requested') throw AppError.conflict('There is no waiting return to delete. Once HR decides a return it stays on record.');
    const removed = await repo.transaction(async (trx) => {
      const locked = await repo.lockReturn(waiting.id, trx);
      if (locked?.status !== 'requested') return false;
      await repo.deleteReturn(waiting.id, trx);
      return true;
    });
    if (!removed) throw AppError.conflict('This return was just decided, so it can\'t be deleted. Reload to see the result.');
    removeUpload(waiting.image_url);
    await audit(actor, 'my_asset', 'delete_return', waiting.id, { request_id: id });
    assetsChanged();
    return { id: waiting.id };
  },

  /** Download check for a hand-over or return photo: the employee it concerns, and the HR roles that see requests or returns. */
  async requireFileAccess(access: ResolvedAccess, url: string) {
    const owner = await repo.imageOwner(url);
    if (owner === undefined) throw AppError.notFound();
    const seesAll = accessService.can(access, PERMISSION_KEYS.assetRequest.view) || accessService.can(access, PERMISSION_KEYS.returnRequest.view);
    if (access.all || seesAll || (owner === access.employeeId && accessService.can(access, keys.view))) return;
    throw AppError.forbidden();
  },
};

