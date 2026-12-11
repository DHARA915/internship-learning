import { db } from '../../config/database.js';
import type { AssetCategory } from '../../types/asset/asset.types.js';
import type { AssetCategoryInput, AssetCategoryQuery } from '../../validators/asset/asset.category.validator.js';

const COLUMNS = ['id', 'name', 'description', 'created_at'] as const;

/** Assets → Asset Categories (Settings). */
export const assetCategoryRepository = {
  async list(filters: AssetCategoryQuery): Promise<AssetCategory[]> {
    const query = db('asset_categories').select(...COLUMNS);
    if (filters.search) query.whereILike('name', `%${filters.search.replace(/[\\%_]/g, '\\$&')}%`);
    return query.orderByRaw(`lower(name) ${filters.order === 'desc' ? 'desc' : 'asc'}`) as unknown as AssetCategory[];
  },

  async findById(id: number): Promise<AssetCategory | undefined> {
    return db('asset_categories').select(...COLUMNS).where({ id }).first();
  },

  /** Another category already has this name (capitals ignored). */
  async nameTaken(name: string, exceptId?: number): Promise<boolean> {
    const query = db('asset_categories').whereRaw('lower(name) = lower(?)', [name]);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async create(input: AssetCategoryInput, userId: number): Promise<number> {
    const [created] = await db('asset_categories').insert({ ...input, created_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: AssetCategoryInput): Promise<void> {
    await db('asset_categories').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('asset_categories').where({ id }).delete();
  },
};
