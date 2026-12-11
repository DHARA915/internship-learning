import { db } from '../../config/database.js';
import type { AssetBatch } from '../../types/asset/asset.types.js';
import type { AssetBatchInput, AssetBatchQuery } from '../../validators/asset/asset.batch.validator.js';

const COLUMNS = ['id', 'batch_number', 'description', 'created_at'] as const;
const ASSET_COUNT = '(select count(*) from assets where assets.batch_id = asset_batches.id)::int as asset_count';
const ITEM_COUNT = '(select count(*) from asset_items join assets on assets.id = asset_items.asset_id where assets.batch_id = asset_batches.id)::int as item_count';

/** Assets → Asset Batches. */
export const assetBatchRepository = {
  async list(filters: AssetBatchQuery): Promise<AssetBatch[]> {
    const query = db('asset_batches').select(...COLUMNS, db.raw(ASSET_COUNT), db.raw(ITEM_COUNT));
    if (filters.search) {
      const like = `%${filters.search.replace(/[\\%_]/g, '\\$&')}%`;
      query.where((builder) => builder.whereILike('batch_number', like).orWhereILike('description', like));
    }
    return query.orderByRaw(`lower(batch_number) ${filters.order === 'desc' ? 'desc' : 'asc'}`) as unknown as AssetBatch[];
  },

  async findById(id: number): Promise<AssetBatch | undefined> {
    return db('asset_batches').select(...COLUMNS, db.raw(ASSET_COUNT), db.raw(ITEM_COUNT)).where({ id }).first();
  },

  /** Another batch already has this number (capitals ignored). */
  async numberTaken(batchNumber: string, exceptId?: number): Promise<boolean> {
    const query = db('asset_batches').whereRaw('lower(batch_number) = lower(?)', [batchNumber]);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async create(input: AssetBatchInput, userId: number): Promise<number> {
    const [created] = await db('asset_batches').insert({ ...input, created_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: AssetBatchInput): Promise<void> {
    await db('asset_batches').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  /** How many assets still use the batch. */
  async usage(id: number): Promise<number> {
    const used = await db('assets').where({ batch_id: id }).count<{ count: string }>('id as count').first();
    return Number(used?.count ?? 0);
  },

  async remove(id: number): Promise<void> {
    await db('asset_batches').where({ id }).delete();
  },
};
