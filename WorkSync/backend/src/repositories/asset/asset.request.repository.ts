import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type {
  AssetAllocationInfo, AssetChoice, AssetItem, AssetPerson, AssetRequestStatus, AssetReturnInfo, AssetReturnRow, MyAsset, ReturnCondition,
} from '../../types/asset/asset.types.js';
import type { AssetRequestQuery, AssetReturnQuery, MyAssetQuery } from '../../validators/asset/asset.request.validator.js';

/** A query runs on the plain connection, or inside a transaction when a rule must read and write under one lock. */
export type Executor = Knex | Knex.Transaction;

const NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
const STAMP = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ${alias}`);
const escapeLike = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;
const LATEST_RETURN = 'left join lateral (select x.* from asset_returns x where x.allocation_id = al.id order by x.id desc limit 1) rt on true';

/** One request with its employee, asset, the unit given (if approved) and its latest return: the shape the three lists read. */
function requestBase(executor: Executor) {
  return executor('asset_requests as r').join('employees as e', 'e.id', 'r.employee_id').join('assets as a', 'a.id', 'r.asset_id').join('asset_categories as c', 'c.id', 'a.category_id')
    .leftJoin('users as u', 'u.id', 'r.decided_by').leftJoin('asset_allocations as al', 'al.request_id', 'r.id').leftJoin('asset_items as i', 'i.id', 'al.asset_item_id')
    .leftJoin('assets as ia', 'ia.id', 'i.asset_id').joinRaw(LATEST_RETURN).leftJoin('users as ru', 'ru.id', 'rt.decided_by');
}

const REQUEST_COLUMNS = (): (string | Knex.Raw)[] => [
  'r.id', 'r.employee_id', db.raw(`${NAME} as employee_name`), 'e.badge_id', 'e.photo_url', 'r.asset_id', 'a.name as asset_name', 'c.name as category_name', 'r.reason', 'r.status',
  'u.full_name as decided_by_name', STAMP('r.decided_at', 'decided_at'), 'r.decision_reason', STAMP('r.created_at', 'created_at'),
  db.raw("(select count(*)::int from asset_items x where x.asset_id = r.asset_id and x.status = 'available') as available"),
  'al.id as allocation_id', 'i.serial_no', 'ia.name as allocated_asset_name', DATE('al.assigned_at', 'assigned_at'), 'al.image_url as allocation_image_url', DATE('al.returned_at', 'returned_at'),
  'rt.id as return_id', 'rt.return_condition', DATE('rt.return_date', 'return_date'), 'rt.note as return_note', 'rt.image_url as return_image_url', 'rt.status as return_status',
  'rt.decision_reason as return_decision_reason', 'ru.full_name as return_decided_by_name', STAMP('rt.decided_at', 'return_decided_at'), STAMP('rt.created_at', 'return_created_at'),
];

interface RawRequest {
  id: number; employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null; asset_id: number; asset_name: string; category_name: string; reason: string;
  status: AssetRequestStatus; decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string; available: number;
  allocation_id: number | null; serial_no: string | null; allocated_asset_name: string | null; assigned_at: string | null; allocation_image_url: string | null; returned_at: string | null;
  return_id: number | null; return_condition: ReturnCondition | null; return_date: string | null; return_note: string | null; return_image_url: string | null; return_status: AssetRequestStatus | null;
  return_decision_reason: string | null; return_decided_by_name: string | null; return_decided_at: string | null; return_created_at: string | null;
}

/** What the page needs of a request row; the service adds the `can` flags. */
export type RequestFacts = Omit<MyAsset, 'can'> & { employee: AssetPerson; available: number; employee_id: number };

const personOf = (row: RawRequest): AssetPerson => ({ id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url });
const allocationOf = (row: RawRequest): AssetAllocationInfo | null => (row.allocation_id && row.serial_no
  ? { id: row.allocation_id, serial_no: row.serial_no, asset_name: row.allocated_asset_name ?? row.asset_name, assigned_at: row.assigned_at!, image_url: row.allocation_image_url, returned_at: row.returned_at } : null);
const returnOf = (row: RawRequest): AssetReturnInfo | null => (row.return_id
  ? {
    id: row.return_id, return_condition: row.return_condition!, return_date: row.return_date!, note: row.return_note, image_url: row.return_image_url, status: row.return_status!,
    decision_reason: row.return_decision_reason, decided_by_name: row.return_decided_by_name, decided_at: row.return_decided_at, created_at: row.return_created_at!,
  } : null);
function shapeRequest(row: RawRequest): RequestFacts {
  return {
    id: row.id, employee_id: row.employee_id, employee: personOf(row), asset_id: row.asset_id, asset_name: row.asset_name, category_name: row.category_name, available: row.available, reason: row.reason,
    status: row.status, decided_by_name: row.decided_by_name, decided_at: row.decided_at, decision_reason: row.decision_reason, created_at: row.created_at,
    allocation: allocationOf(row), return: returnOf(row),
  };
}

interface RawReturn {
  id: number; allocation_id: number; employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null; asset_name: string; serial_no: string; assigned_at: string;
  return_condition: ReturnCondition; return_date: string; note: string | null; image_url: string | null; status: AssetRequestStatus; decision_reason: string | null;
  decided_by_name: string | null; decided_at: string | null; created_at: string;
}
export type ReturnFacts = Omit<AssetReturnRow, 'can'> & { employee_id: number };

function returnBase(executor: Executor) {
  return executor('asset_returns as rt').join('asset_allocations as al', 'al.id', 'rt.allocation_id').join('employees as e', 'e.id', 'al.employee_id').join('asset_items as i', 'i.id', 'al.asset_item_id')
    .join('assets as a', 'a.id', 'i.asset_id').leftJoin('users as u', 'u.id', 'rt.decided_by');
}
const RETURN_COLUMNS = (): (string | Knex.Raw)[] => [
  'rt.id', 'rt.allocation_id', 'al.employee_id', db.raw(`${NAME} as employee_name`), 'e.badge_id', 'e.photo_url', 'a.name as asset_name', 'i.serial_no', DATE('al.assigned_at', 'assigned_at'),
  'rt.return_condition', DATE('rt.return_date', 'return_date'), 'rt.note', 'rt.image_url', 'rt.status', 'rt.decision_reason', 'u.full_name as decided_by_name', STAMP('rt.decided_at', 'decided_at'),
  STAMP('rt.created_at', 'created_at'),
];
const shapeReturn = (row: RawReturn): ReturnFacts => ({
  id: row.id, allocation_id: row.allocation_id, employee_id: row.employee_id, employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
  asset_name: row.asset_name, serial_no: row.serial_no, assigned_at: row.assigned_at, return_condition: row.return_condition, return_date: row.return_date, note: row.note, image_url: row.image_url,
  status: row.status, decision_reason: row.decision_reason, decided_by_name: row.decided_by_name, decided_at: row.decided_at, created_at: row.created_at,
});

export interface LockedRequest { id: number; employee_id: number; asset_id: number; status: AssetRequestStatus }
export interface LockedReturn { id: number; allocation_id: number; employee_id: number; item_id: number; return_condition: ReturnCondition; status: AssetRequestStatus; assigned_at: string; image_url: string | null }

/** Assets → Request and Allocation: requests, the units given and the returns. */
export const assetRequestRepository = {
  transaction<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return db.transaction(work);
  },

  // ---- My Assets (the signed-in employee) ----
  async listMine(employeeId: number, filters: MyAssetQuery): Promise<{ rows: RequestFacts[]; total: number }> {
    const query = requestBase(db).where('r.employee_id', employeeId);
    if (filters.status) query.where('r.status', filters.status);
    if (filters.return) query.whereNotNull('rt.id');
    if (filters.search) { const like = escapeLike(filters.search); query.where((builder) => builder.whereILike('a.name', like).orWhereILike('i.serial_no', like).orWhereILike('c.name', like)); }
    return page(query, filters.page, filters.per_page, 'r.id');
  },

  async findRequest(id: number, executor: Executor = db): Promise<RequestFacts | undefined> {
    const row = (await requestBase(executor).select(REQUEST_COLUMNS()).where('r.id', id).first()) as RawRequest | undefined;
    return row ? shapeRequest(row) : undefined;
  },

  /** The assets an employee can ask for: those with at least one available unit. */
  async askableAssets(): Promise<AssetChoice[]> {
    return db('assets as a').join('asset_categories as c', 'c.id', 'a.category_id').join('asset_items as i', 'i.asset_id', 'a.id').where('i.status', 'available')
      .select('a.id', 'a.name', 'c.name as category_name').count<{ available: string }[]>('i.id as available').groupBy('a.id', 'a.name', 'c.name').orderBy('a.name')
      .then((rows) => (rows as unknown as (Omit<AssetChoice, 'available'> & { available: string })[]).map((row) => ({ ...row, available: Number(row.available) })));
  },

  async availableCount(assetId: number): Promise<number> {
    const row = await db('asset_items').where({ asset_id: assetId, status: 'available' }).count<{ count: string }>('id as count').first();
    return Number(row?.count ?? 0);
  },

  /** The employee already has a waiting request for this asset. */
  async hasOpenRequest(employeeId: number, assetId: number, exceptId?: number): Promise<boolean> {
    const query = db('asset_requests').where({ employee_id: employeeId, asset_id: assetId, status: 'requested' });
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async createRequest(employeeId: number, assetId: number, reason: string): Promise<number> {
    const [created] = await db('asset_requests').insert({ employee_id: employeeId, asset_id: assetId, reason }).returning('id');
    return created.id as number;
  },



  // ---- Asset Requests (the approver) ----
  async listRequests(filters: AssetRequestQuery, excludeEmployeeId: number | null): Promise<{ rows: RequestFacts[]; total: number }> {
    const query = requestBase(db);
    if (excludeEmployeeId !== null) query.whereNot('r.employee_id', excludeEmployeeId);
    if (filters.status) query.where('r.status', filters.status);
    if (filters.search) { const like = escapeLike(filters.search); query.where((builder) => builder.whereRaw(`${NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like).orWhereILike('a.name', like).orWhereILike('i.serial_no', like)); }
    const result = await page(query, filters.page, filters.per_page, 'r.id', filters.status === 'requested' ? 'asc' : 'desc');
    return result;
  },

  /** Units of the asset that can be handed over. */
  async availableItems(assetId: number): Promise<AssetItem[]> {
    return db('asset_items').where({ asset_id: assetId, status: 'available' }).select('id', 'asset_id', 'serial_no', 'status', 'created_at').orderByRaw('length(serial_no), lower(serial_no)') as unknown as AssetItem[];
  },

  /** Every asset with its available count (the approver may choose another asset than the one asked for). */
  async assetChoices(): Promise<AssetChoice[]> {
    const rows = await db('assets as a').join('asset_categories as c', 'c.id', 'a.category_id').leftJoin('asset_items as i', function joinAvailable() { this.on('i.asset_id', 'a.id').andOnVal('i.status', 'available'); })
      .select('a.id', 'a.name', 'c.name as category_name').count<{ available: string }[]>('i.id as available').groupBy('a.id', 'a.name', 'c.name').orderBy('a.name');
    return (rows as unknown as (Omit<AssetChoice, 'available'> & { available: string })[]).map((row) => ({ ...row, available: Number(row.available) }));
  },

  // ---- changes made under a lock ----
  async changeRequest(id: number, assetId: number, reason: string, trx: Knex.Transaction): Promise<void> {
    await trx('asset_requests').where({ id }).update({ asset_id: assetId, reason, updated_at: trx.fn.now() });
  },

  async deleteRequest(id: number, trx: Knex.Transaction): Promise<void> {
    await trx('asset_requests').where({ id }).delete();
  },

  /** `image` undefined keeps the saved file, null removes it, an object replaces it. */
  async changeReturn(id: number, input: { return_condition: ReturnCondition; return_date: string; note: string | null }, image: { url: string; name: string } | null | undefined, trx: Knex.Transaction): Promise<void> {
    await trx('asset_returns').where({ id }).update({ ...input, ...(image === undefined ? {} : { image_url: image?.url ?? null, image_name: image?.name ?? null }), updated_at: trx.fn.now() });
  },

  async deleteReturn(id: number, trx: Knex.Transaction): Promise<void> {
    await trx('asset_returns').where({ id }).delete();
  },

  async lockRequest(id: number, trx: Knex.Transaction): Promise<LockedRequest | undefined> {
    return trx('asset_requests').where({ id }).forUpdate().first('id', 'employee_id', 'asset_id', 'status');
  },

  async lockItem(id: number, trx: Knex.Transaction): Promise<{ id: number; asset_id: number; serial_no: string; status: string } | undefined> {
    return trx('asset_items').where({ id }).forUpdate().first('id', 'asset_id', 'serial_no', 'status');
  },

  async setItemStatus(itemId: number, status: string, trx: Knex.Transaction): Promise<void> {
    await trx('asset_items').where({ id: itemId }).update({ status, updated_at: trx.fn.now() });
  },

  async createAllocation(input: { request_id: number; asset_item_id: number; employee_id: number; assigned_at: string; assigned_by: number; image_url: string | null; image_name: string | null }, trx: Knex.Transaction): Promise<number> {
    const [created] = await trx('asset_allocations').insert(input).returning('id');
    return created.id as number;
  },

  async decideRequest(id: number, status: 'approved' | 'rejected', userId: number, reason: string | null, trx: Knex.Transaction): Promise<void> {
    await trx('asset_requests').where({ id }).update({ status, decided_by: userId, decided_at: trx.fn.now(), decision_reason: reason, updated_at: trx.fn.now() });
  },

  // ---- Returns ----
  async findReturn(id: number, executor: Executor = db): Promise<ReturnFacts | undefined> {
    const row = (await returnBase(executor).select(RETURN_COLUMNS()).where('rt.id', id).first()) as RawReturn | undefined;
    return row ? shapeReturn(row) : undefined;
  },

  async listReturns(filters: AssetReturnQuery, excludeEmployeeId: number | null): Promise<{ rows: ReturnFacts[]; total: number }> {
    const query = returnBase(db);
    if (excludeEmployeeId !== null) query.whereNot('al.employee_id', excludeEmployeeId);
    if (filters.status) query.where('rt.status', filters.status);
    if (filters.condition) query.where('rt.return_condition', filters.condition);
    if (filters.search) { const like = escapeLike(filters.search); query.where((builder) => builder.whereRaw(`${NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like).orWhereILike('a.name', like).orWhereILike('i.serial_no', like)); }
    const total = Number((await db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('rt.id').as('found')))[0]?.count ?? 0);
    const rows = (await query.clone().select(RETURN_COLUMNS()).orderByRaw("(rt.status = 'requested') desc").orderBy('rt.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page)) as unknown as RawReturn[];
    return { rows: rows.map(shapeReturn), total };
  },

  /** The open allocation of a request (the unit is still with the employee), if any. */
  async openAllocation(requestId: number): Promise<{ id: number; employee_id: number; assigned_at: string; item_id: number } | undefined> {
    return db('asset_allocations').where({ request_id: requestId }).whereNull('returned_at').first('id', 'employee_id', db.raw("to_char(assigned_at, 'YYYY-MM-DD') as assigned_at"), 'asset_item_id as item_id');
  },

  async hasOpenReturn(allocationId: number, exceptId?: number): Promise<boolean> {
    const query = db('asset_returns').where({ allocation_id: allocationId, status: 'requested' });
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async createReturn(input: { allocation_id: number; return_condition: ReturnCondition; return_date: string; note: string | null; image_url: string | null; image_name: string | null }): Promise<number> {
    const [created] = await db('asset_returns').insert(input).returning('id');
    return created.id as number;
  },



  async lockReturn(id: number, trx: Knex.Transaction): Promise<LockedReturn | undefined> {
    return trx('asset_returns as rt').join('asset_allocations as al', 'al.id', 'rt.allocation_id').where('rt.id', id).forUpdate('rt')
      .first('rt.id', 'rt.allocation_id', 'al.employee_id', 'al.asset_item_id as item_id', 'rt.return_condition', 'rt.status', trx.raw("to_char(al.assigned_at, 'YYYY-MM-DD') as assigned_at"), 'rt.image_url');
  },

  async decideReturn(id: number, status: 'approved' | 'rejected', userId: number, reason: string | null, trx: Knex.Transaction): Promise<void> {
    await trx('asset_returns').where({ id }).update({ status, decided_by: userId, decided_at: trx.fn.now(), decision_reason: reason, updated_at: trx.fn.now() });
  },

  async closeAllocation(allocationId: number, returnedAt: string, trx: Knex.Transaction): Promise<void> {
    await trx('asset_allocations').where({ id: allocationId }).update({ returned_at: returnedAt, updated_at: trx.fn.now() });
  },

  /** Who owns a hand-over or return photo (for the download check): the employee the unit was given to. */
  async imageOwner(url: string): Promise<number | undefined> {
    const row = await db('asset_allocations as al').leftJoin('asset_returns as rt', 'rt.allocation_id', 'al.id').where('al.image_url', url).orWhere('rt.image_url', url).first('al.employee_id');
    return row?.employee_id as number | undefined;
  },
};

async function page(query: Knex.QueryBuilder, pageNumber: number, perPage: number, orderColumn: string, direction: 'asc' | 'desc' = 'desc'): Promise<{ rows: RequestFacts[]; total: number }> {
  const total = Number((await db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('r.id').as('found')))[0]?.count ?? 0);
  const rows = (await query.clone().select(REQUEST_COLUMNS()).orderBy(orderColumn, direction).limit(perPage).offset((pageNumber - 1) * perPage)) as unknown as RawRequest[];
  return { rows: rows.map(shapeRequest), total };
}
