import type { Knex } from 'knex';
import { escapeLike } from '../../utils/sqlText.js';
import { db } from '../../config/database.js';
import { companyToday } from '../../utils/companyTime.js';
import type { Asset, AssetItem, AssetItemStatus } from '../../types/asset/asset.types.js';
import type { AssetCreateInput, AssetItemQuery, AssetQuery, AssetUpdateInput } from '../../validators/asset/asset.validator.js';

interface RawAsset extends Omit<Asset, 'cost_per_item' | 'total' | 'allocated' | 'available' | 'status' | 'expired'> {
  cost_per_item: string; total: string; allocated: string; available: string;
}


/** The asset with its category, batch and the item counts the status is worked out from. */
function base(connection: Knex | Knex.Transaction) {
  const counts = connection('asset_items').select('asset_id')
    .count('id as total').select(connection.raw("count(id) filter (where status = 'allocated') as allocated"), connection.raw("count(id) filter (where status = 'available') as available"))
    .groupBy('asset_id').as('counts');
  return connection('assets as a').join('asset_categories as c', 'c.id', 'a.category_id').join('asset_batches as b', 'b.id', 'a.batch_id').leftJoin(counts, 'counts.asset_id', 'a.id')
    .select('a.id', 'a.name', 'a.serial_start', 'a.purchase_date', 'a.cost_per_item', 'a.category_id', 'c.name as category_name', 'a.batch_id', 'b.batch_number',
      'a.warranty_expiry', 'a.description', 'a.created_at', connection.raw('coalesce(counts.total, 0) as total'), connection.raw('coalesce(counts.allocated, 0) as allocated'), connection.raw('coalesce(counts.available, 0) as available'));
}

function shape(row: RawAsset): Asset {
  const available = Number(row.available);
  return {
    ...row, cost_per_item: Number(row.cost_per_item), total: Number(row.total), allocated: Number(row.allocated), available,
    status: available > 0 ? 'available' : 'not_available',
    expired: !!row.warranty_expiry && String(row.warranty_expiry) < companyToday(),
  };
}

/** Assets → Assets and their items. */
export const assetRepository = {
  transaction<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return db.transaction(work);
  },

  async list(filters: AssetQuery): Promise<{ rows: Asset[]; total: number }> {
    const today = companyToday();
    const query = base(db);
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((builder) => builder.whereILike('a.name', like).orWhereILike('c.name', like).orWhereILike('b.batch_number', like)
        .orWhereExists(db('asset_items as i').whereRaw('i.asset_id = a.id').whereILike('i.serial_no', like)));
    }
    if (filters.status === 'available') query.whereRaw('coalesce(counts.available, 0) > 0');
    if (filters.status === 'not_available') query.whereRaw('coalesce(counts.available, 0) = 0');
    if (filters.warranty === 'expired') query.where('a.warranty_expiry', '<', today);
    if (filters.warranty === 'active') query.where('a.warranty_expiry', '>=', today);
    if (filters.warranty === 'none') query.whereNull('a.warranty_expiry');
    if (filters.category_id) query.where('a.category_id', filters.category_id);
    if (filters.batch_id) query.where('a.batch_id', filters.batch_id);
    if (filters.purchase_from) query.where('a.purchase_date', '>=', filters.purchase_from);
    if (filters.purchase_to) query.where('a.purchase_date', '<=', filters.purchase_to);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('a.id').as('found')),
      query.clone().orderBy('a.purchase_date', 'desc').orderBy('a.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: (rows as unknown as RawAsset[]).map(shape), total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number, connection: Knex | Knex.Transaction = db): Promise<Asset | undefined> {
    const row = (await base(connection).where('a.id', id).first()) as RawAsset | undefined;
    return row ? shape(row) : undefined;
  },

  async create(input: AssetCreateInput, serials: string[], userId: number, trx: Knex.Transaction): Promise<number> {
    const { quantity: _quantity, ...fields } = input;
    const [created] = await trx('assets').insert({ ...fields, created_by: userId }).returning('id');
    const assetId = created.id as number;
    await trx('asset_items').insert(serials.map((serial_no) => ({ asset_id: assetId, serial_no })));
    return assetId;
  },

  async update(id: number, input: AssetUpdateInput): Promise<void> {
    await db('assets').where({ id }).update({ ...input, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('assets').where({ id }).delete();
  },

  /** Serial numbers that already exist (capitals ignored), with the asset that owns each. */
  async existingSerials(serials: string[]): Promise<{ serial_no: string; asset_name: string }[]> {
    if (!serials.length) return [];
    return db('asset_items as i').join('assets as a', 'a.id', 'i.asset_id').whereRaw('lower(i.serial_no) = any(?)', [serials.map((serial) => serial.toLowerCase())])
      .select('i.serial_no', 'a.name as asset_name').orderBy('i.serial_no') as unknown as { serial_no: string; asset_name: string }[];
  },

  /** Every serial that starts with this text: the series a duplicate continues. */
  async serialsStartingWith(prefix: string): Promise<string[]> {
    const rows = await db('asset_items').whereILike('serial_no', `${prefix.replace(/[\\%_]/g, '\\$&')}%`).select('serial_no');
    return rows.map((row) => row.serial_no as string);
  },

  async listItems(assetId: number, filters: AssetItemQuery): Promise<AssetItem[]> {
    const query = db('asset_items').where({ asset_id: assetId }).select('id', 'asset_id', 'serial_no', 'status', 'created_at');
    if (filters.search) query.whereILike('serial_no', escapeLike(filters.search));
    if (filters.status) query.where({ status: filters.status });
    return query.orderByRaw('length(serial_no), lower(serial_no)') as unknown as AssetItem[];
  },

  async findItem(assetId: number, itemId: number): Promise<AssetItem | undefined> {
    return db('asset_items').where({ id: itemId, asset_id: assetId }).first('id', 'asset_id', 'serial_no', 'status', 'created_at');
  },

  /** Items of this asset that are with employees (so the asset cannot be deleted): their serial numbers. */
  async allocatedSerials(assetId: number): Promise<string[]> {
    const rows = await db('asset_items').where({ asset_id: assetId, status: 'allocated' }).orderBy('serial_no').select('serial_no');
    return rows.map((row) => row.serial_no as string);
  },

  /** How many times the items of an asset were handed over (a request names only a category, so hand-overs are what keeps an asset on record). */
  async handovers(assetId: number): Promise<number> {
    const row = await db('asset_allocations as al').join('asset_items as i', 'i.id', 'al.asset_item_id').where('i.asset_id', assetId).count<{ count: string }>('al.id as count').first();
    return Number(row?.count ?? 0);
  },

  /** How many items this asset has (removed automatically along with it, once nothing blocks the delete). */
  async itemCount(assetId: number): Promise<number> {
    const row = await db('asset_items').where({ asset_id: assetId }).count<{ count: string }>('id as count').first();
    return Number(row?.count ?? 0);
  },

  /** How many times one item was handed over. */
  async itemHandovers(itemId: number): Promise<number> {
    const row = await db('asset_allocations').where({ asset_item_id: itemId }).count<{ count: string }>('id as count').first();
    return Number(row?.count ?? 0);
  },

  async addItem(assetId: number, serial: string): Promise<number> {
    const [created] = await db('asset_items').insert({ asset_id: assetId, serial_no: serial }).returning('id');
    return created.id as number;
  },

  async updateItem(itemId: number, input: { serial_no: string; status: AssetItemStatus }): Promise<void> {
    await db('asset_items').where({ id: itemId }).update({ ...input, updated_at: db.fn.now() });
  },

  async removeItem(itemId: number): Promise<void> {
    await db('asset_items').where({ id: itemId }).delete();
  },
};
