import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { assetCategoryRepository as repo } from '../../repositories/asset/asset.category.repository.js';
import { assetCategorySchema, type AssetCategoryQuery } from '../../validators/asset/asset.category.validator.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assetsChanged, audit } from './asset.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

const keys = PERMISSION_KEYS.assetCategory;

async function findOr404(id: number) {
  const category = await repo.findById(id);
  if (!category) throw AppError.notFound('This asset category no longer exists. Reload the list to see the current categories.');
  return category;
}

async function parse(body: unknown, exceptId?: number) {
  const input = assetCategorySchema.parse(body);
  if (await repo.nameTaken(input.name, exceptId)) throw invalid({ name: `A category named "${input.name}" already exists. Use another name, or edit the existing one.` });
  return input;
}

/** Assets → Asset Categories (Settings): the kinds of asset. Everyone who may open the page reads them; HR manager and Admin change them. */
export const assetCategoryService = {
  /** Lists asset categories. */
  list(access: ResolvedAccess, query: AssetCategoryQuery) {
    accessService.require(access, keys.view);
    return repo.list(query);
  },

  /** Creates a category after checking the name is unique. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = await parse(body);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'asset_category', 'create', id, { name: input.name });
    assetsChanged();
    return findOr404(id);
  },

  /** Renames a category after checking the new name is unique. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    const input = await parse(body, id);
    await repo.update(id, input);
    await audit(actor, 'asset_category', 'update', id, { name: input.name });
    assetsChanged();
    return findOr404(id);
  },

  /** Deletes a category; refused with the usage counts if it still has assets or requests. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const category = await findOr404(id);
    const used = await repo.usage(id);
    if (used.assets || used.requests) {
      const parts = [used.assets && `${used.assets} ${used.assets === 1 ? 'asset' : 'assets'}`, used.requests && `${used.requests} asset ${used.requests === 1 ? 'request' : 'requests'}`].filter(Boolean).join(' and ');
      throw AppError.conflict(`"${category.name}" is already in use (${parts}), so it can't be deleted.${used.assets ? ' Move its assets to another category first (edit the asset and choose a different category).' : ' Requests stay on record.'}`);
    }
    await repo.remove(id);
    await audit(actor, 'asset_category', 'delete', id, { name: category.name });
    assetsChanged();
    return { id };
  },
};
