import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { companyToday } from '../../utils/companyTime.js';
import { nextSerial, serialSeries } from '../../utils/assetSerial.js';
import { accessService } from '../access/access.service.js';
import { assetRepository as repo } from '../../repositories/asset/asset.repository.js';
import { assetCategoryRepository as categoryRepo } from '../../repositories/asset/asset.category.repository.js';
import { assetBatchRepository as batchRepo } from '../../repositories/asset/asset.batch.repository.js';
import { assetCreateSchema, assetItemSchema, assetPreviewSchema, assetUpdateSchema, type AssetItemQuery, type AssetQuery } from '../../validators/asset/asset.validator.js';
import type { Asset, AssetDetail, AssetItem, AssetLifecycleStep, AssetPreview } from '../../types/asset/asset.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assetsChanged, audit } from './asset.shared.js';

const keys = PERMISSION_KEYS.asset;
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
const listOf = (serials: string[]) => `${serials.slice(0, 3).join(', ')}${serials.length > 3 ? ` and ${serials.length - 3} more` : ''}`;

async function findOr404(id: number) {
  const asset = await repo.findById(id);
  if (!asset) throw AppError.notFound('This asset no longer exists. Reload the list to see the current assets.');
  return asset;
}

async function findItemOr404(assetId: number, itemId: number) {
  const item = await repo.findItem(assetId, itemId);
  if (!item) throw AppError.notFound('This item no longer exists. Reload the asset to see its current items.');
  return item;
}

/** Category and batch must still exist (someone may have removed them while the form was open). */
async function checkReferences(categoryId: number, batchId: number) {
  const errors: Record<string, string> = {};
  if (!(await categoryRepo.findById(categoryId))) errors.category_id = 'This category no longer exists. Choose another one.';
  if (!(await batchRepo.findById(batchId))) errors.batch_id = 'This batch no longer exists. Choose another one.';
  if (Object.keys(errors).length) throw invalid(errors);
}

/** What happened to the asset so far: bought, items added, and where the warranty stands. */
function lifecycleOf(asset: Asset): AssetLifecycleStep[] {
  const steps: AssetLifecycleStep[] = [
    { key: 'purchased', label: `Purchased (${plural(asset.total, 'item')}, ${asset.cost_per_item.toFixed(2)} each)`, date: asset.purchase_date, state: 'done' },
    { key: 'items', label: `${plural(asset.allocated, 'item')} with employees, ${asset.available} available`, date: companyToday(), state: 'ok' },
  ];
  if (asset.warranty_expiry) steps.push({ key: 'warranty', label: asset.expired ? 'Warranty ended' : 'Warranty ends', date: asset.warranty_expiry, state: asset.expired ? 'expired' : 'ok' });
  return steps;
}

/** The asset with its lifecycle; what create and update answer with (the caller already passed its own permission check). */
async function detailOf(id: number): Promise<AssetDetail> {
  const asset = await findOr404(id);
  return { ...asset, lifecycle: lifecycleOf(asset) };
}

/** Assets → Assets: one record per purchase, with its items. HR manager and Admin manage them; HR executive only views. */
export const assetService = {
  /** Lists assets with their status, counts and available/allocated numbers worked out from their items. */
  async list(access: ResolvedAccess, query: AssetQuery) {
    accessService.require(access, keys.view);
    const { rows, total } = await repo.list(query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  /** One asset with its lifecycle (purchased, items in use, warranty status). */
  async get(access: ResolvedAccess, id: number): Promise<AssetDetail> {
    accessService.require(access, keys.view);
    return detailOf(id);
  },

  /** The first and last serial the form will create, and any that already exist: shown live under the quantity. */
  async preview(access: ResolvedAccess, query: unknown): Promise<AssetPreview> {
    accessService.require(access, keys.create);
    const input = assetPreviewSchema.parse(query);
    if (!input.serial_start) return { first: null, last: null, count: 0, clashes: [] };
    const serials = serialSeries(input.serial_start, input.quantity);
    return { first: serials[0] ?? null, last: serials.at(-1) ?? null, count: serials.length, clashes: await repo.existingSerials(serials) };
  },

  /** Creates an asset and its items from the serial series; refused if any generated serial already exists or is too long. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = assetCreateSchema.parse(body);
    await checkReferences(input.category_id, input.batch_id);
    const serials = serialSeries(input.serial_start, input.quantity);
    if (serials.some((serial) => serial.length > 80)) throw invalid({ serial_start: 'The serial numbers would be longer than 80 characters. Use a shorter start.' });
    const clashes = await repo.existingSerials(serials);
    if (clashes.length) {
      throw invalid({ serial_start: `Serial ${clashes[0]!.serial_no} already exists (${clashes[0]!.asset_name})${clashes.length > 1 ? `, and ${clashes.length - 1} more` : ''}. Start the series at a number that is free.` });
    }
    const id = await repo.transaction((trx) => repo.create(input, serials, actor.userId, trx));
    await audit(actor, 'asset', 'create', id, { name: input.name, items: input.quantity, first: serials[0], last: serials.at(-1) });
    assetsChanged();
    return detailOf(id);
  },

  /** Updates an asset's details after re-checking its category and batch still exist. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    const input = assetUpdateSchema.parse(body);
    await checkReferences(input.category_id, input.batch_id);
    await repo.update(id, input);
    await audit(actor, 'asset', 'update', id, { name: input.name });
    assetsChanged();
    return detailOf(id);
  },

  /** What deleting this asset would affect, for the delete-confirmation dialog: items with employees or ever handed over block it; its other items are removed along with it. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, keys.delete);
    const asset = await findOr404(id);
    const [withEmployees, handovers, itemCount] = await Promise.all([repo.allocatedSerials(id), repo.handovers(id), repo.itemCount(id)]);
    return {
      record_label: asset.name,
      blocked: [
        { key: 'with_employees', label: 'With Employees', count: withEmployees.length, items: withEmployees.map((serial) => ({ label: serial })) },
        { key: 'handovers', label: 'Hand-over History', count: handovers },
      ],
      related: [{ key: 'items', label: 'Items', count: itemCount }],
      blocked_hint: 'Get the items with employees returned first, or mark hand-over history items Damaged or Lost instead of deleting the asset.',
    };
  },

  /** Deletes an asset; refused if any item is with an employee, or if any item was ever handed over (history stays). */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const asset = await findOr404(id);
    const withEmployees = await repo.allocatedSerials(id);
    if (withEmployees.length) {
      throw AppError.conflict(`"${asset.name}" has ${plural(withEmployees.length, 'item')} with employees (${listOf(withEmployees)}), so it can't be deleted. Get ${withEmployees.length === 1 ? 'it' : 'them'} returned first.`);
    }
    const handovers = await repo.handovers(id);
    if (handovers) throw AppError.conflict(`"${asset.name}" has ${plural(handovers, 'hand-over')} of its items on record, so it can't be deleted: the history of who held what stays. Mark the items you no longer use as Damaged or Lost to take them out of stock.`);
    await repo.remove(id);
    await audit(actor, 'asset', 'delete', id, { name: asset.name, items: asset.total });
    assetsChanged();
    return { id };
  },

  /** Lists the items (units) of one asset. */
  async listItems(access: ResolvedAccess, assetId: number, query: AssetItemQuery): Promise<AssetItem[]> {
    accessService.require(access, keys.view);
    await findOr404(assetId);
    return repo.listItems(assetId, query);
  },

  /** A new item next to the others: the next number of the same serial series, available. */
  async duplicateItem(actor: Actor, assetId: number, itemId: number) {
    accessService.require(actor.access, keys.create);
    await findOr404(assetId);
    const source = await findItemOr404(assetId, itemId);
    const prefix = source.serial_no.replace(/\d+$/, '');
    const serial = nextSerial(source.serial_no, await repo.serialsStartingWith(prefix));
    const newId = await repo.addItem(assetId, serial);
    await audit(actor, 'asset_item', 'duplicate', newId, { asset_id: assetId, from: source.serial_no, serial });
    assetsChanged();
    return findItemOr404(assetId, newId);
  },

  /** Edits an item's serial number or status; refused while it is with an employee, and serials must stay unique. */
  async updateItem(actor: Actor, assetId: number, itemId: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(assetId);
    const item = await findItemOr404(assetId, itemId);
    const input = assetItemSchema.parse(body);
    if (item.status === 'allocated') throw AppError.conflict(`${item.serial_no} is with an employee, so it can't be edited. It can be edited after it is returned.`);
    const clash = (await repo.existingSerials([input.serial_no])).find((found) => found.serial_no.toLowerCase() === input.serial_no.toLowerCase());
    const sameItem = input.serial_no.toLowerCase() === item.serial_no.toLowerCase();
    if (clash && !sameItem) throw invalid({ serial_no: `Serial ${clash.serial_no} already exists (${clash.asset_name}). Use a different serial number.` });
    await repo.updateItem(itemId, input);
    await audit(actor, 'asset_item', 'update', itemId, { asset_id: assetId, serial: input.serial_no, status: input.status });
    assetsChanged();
    return findItemOr404(assetId, itemId);
  },

  /** Deletes an item; refused while it is with an employee, or if it was ever handed over (history stays). */
  async removeItem(actor: Actor, assetId: number, itemId: number) {
    accessService.require(actor.access, keys.delete);
    await findOr404(assetId);
    const item = await findItemOr404(assetId, itemId);
    if (item.status === 'allocated') throw AppError.conflict(`${item.serial_no} is with an employee, so it can't be deleted. Delete it after it is returned.`);
    const handovers = await repo.itemHandovers(itemId);
    if (handovers) throw AppError.conflict(`${item.serial_no} was handed over ${plural(handovers, 'time')}, so it can't be deleted: the history of who held it stays. Mark it Damaged or Lost to take it out of stock.`);
    await repo.removeItem(itemId);
    await audit(actor, 'asset_item', 'delete', itemId, { asset_id: assetId, serial: item.serial_no });
    assetsChanged();
    return { id: itemId };
  },
};
