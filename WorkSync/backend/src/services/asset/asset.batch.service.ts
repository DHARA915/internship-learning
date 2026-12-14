import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { assetBatchRepository as repo } from '../../repositories/asset/asset.batch.repository.js';
import { assetBatchSchema, type AssetBatchQuery } from '../../validators/asset/asset.batch.validator.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assetsChanged, audit } from './asset.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

const keys = PERMISSION_KEYS.assetBatch;

async function findOr404(id: number) {
  const batch = await repo.findById(id);
  if (!batch) throw AppError.notFound('This batch no longer exists. Reload the list to see the current batches.');
  return batch;
}

async function parse(body: unknown, exceptId?: number) {
  const input = assetBatchSchema.parse(body);
  if (await repo.numberTaken(input.batch_number, exceptId)) throw invalid({ batch_number: `Batch "${input.batch_number}" already exists. Use another batch number, or edit the existing batch.` });
  return input;
}

/** Assets → Asset Batches: the purchase lots assets are grouped under. HR manager and Admin manage them; HR executive only views. */
export const assetBatchService = {
  /** Lists asset batches. */
  list(access: ResolvedAccess, query: AssetBatchQuery) {
    accessService.require(access, keys.view);
    return repo.list(query);
  },

  /** Creates a batch after checking the batch number is unique. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = await parse(body);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'asset_batch', 'create', id, { batch_number: input.batch_number });
    assetsChanged();
    return findOr404(id);
  },

  /** Edits a batch's details after checking the batch number is unique. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    const input = await parse(body, id);
    await repo.update(id, input);
    await audit(actor, 'asset_batch', 'update', id, { batch_number: input.batch_number });
    assetsChanged();
    return findOr404(id);
  },

  /** Deletes a batch; refused with the usage counts if any asset still belongs to it. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const batch = await findOr404(id);
    const used = await repo.usage(id);
    if (used) throw AppError.conflict(`Batch "${batch.batch_number}" is already in use (${used} ${used === 1 ? 'asset' : 'assets'}, ${batch.item_count} ${batch.item_count === 1 ? 'item' : 'items'}), so it can't be deleted. Move those assets to another batch first (edit the asset and choose a different batch).`);
    await repo.remove(id);
    await audit(actor, 'asset_batch', 'delete', id, { batch_number: batch.batch_number });
    assetsChanged();
    return { id };
  },
};
