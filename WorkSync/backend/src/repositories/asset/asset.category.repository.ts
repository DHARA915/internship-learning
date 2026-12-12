import { db } from '../../config/database.js';
import type { AssetCategory } from '../../types/asset/asset.types.js';
import type { AssetCategoryInput, AssetCategoryQuery } from '../../validators/asset/asset.category.validator.js';

const COLUMNS = ['id', 'name', 'description', 'created_at'] as const;
const ASSET_COUNT = '(select count(*) from assets where assets.category_id = asset_categories.id)::int as asset_count';

/** Assets → Asset Categories (Settings). */
export const assetCategoryRepository = {
  async list(filters: AssetCategoryQuery): Promise<AssetCategory[]> {
    const query = db('asset_categories').select(...COLUMNS, db.raw(ASSET_COUNT));
    if (filters.search) query.whereILike('name', `%${filters.search.replace(/[\\%_]/g, '\\$&')}%`);
    return query.orderByRaw(`lower(name) ${filters.order === 'desc' ? 'desc' : 'asc'}`) as unknown as AssetCategory[];
  },

  async findById(id: number): Promise<AssetCategory | undefined> {
    return db('asset_categories').select(...COLUMNS, db.raw(ASSET_COUNT)).where({ id }).first();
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

  /** How many assets still use the category. */
  /** What uses the category: the assets filed under it and the requests that asked for it. */
  async usage(id: number): Promise<{ assets: number; requests: number }> {
    const [assets, requests] = await Promise.all([
      db('assets').where({ category_id: id }).count<{ count: string }>('id as count').first(),
      db('asset_requests').where({ category_id: id }).count<{ count: string }>('id as count').first(),
    ]);
    return { assets: Number(assets?.count ?? 0), requests: Number(requests?.count ?? 0) };
  },

  async remove(id: number): Promise<void> {
    await db('asset_categories').where({ id }).delete();
  },
};
