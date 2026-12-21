import { db } from '../../config/database.js';
import { EMPLOYEE_NAME, escapeLike } from '../../utils/sqlText.js';
import type { AssetHistoryRow, ReturnCondition } from '../../types/asset/asset.types.js';
import type { AssetHistoryQuery } from '../../validators/asset/asset.history.validator.js';


interface RawHistory {
  id: number; asset_id: number; asset_name: string; category_name: string; serial_no: string; employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null;
  assigned_at: string; returned_at: string | null; return_condition: ReturnCondition | null;
}

/** Assets → Asset History: every hand-over (`asset_allocations`) with the unit, the employee and the accepted return, newest first. */
export const assetHistoryRepository = {
  async list(filters: AssetHistoryQuery): Promise<{ rows: AssetHistoryRow[]; total: number }> {
    const query = db('asset_allocations as al').join('asset_items as i', 'i.id', 'al.asset_item_id').join('assets as a', 'a.id', 'i.asset_id').join('asset_categories as c', 'c.id', 'a.category_id')
      .join('employees as e', 'e.id', 'al.employee_id')
      .leftJoin('asset_returns as rt', function acceptedReturn() { this.on('rt.allocation_id', 'al.id').andOnVal('rt.status', 'approved'); });
    if (filters.status === 'with_employee') query.whereNull('al.returned_at');
    if (filters.status === 'returned') query.whereNotNull('al.returned_at');
    if (filters.condition) query.where('rt.return_condition', filters.condition);
    if (filters.assigned_from) query.where('al.assigned_at', '>=', filters.assigned_from);
    if (filters.assigned_to) query.where('al.assigned_at', '<=', filters.assigned_to);
    if (filters.employee_id) query.where('al.employee_id', filters.employee_id);
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((builder) => builder.whereRaw(`${EMPLOYEE_NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like).orWhereILike('a.name', like).orWhereILike('i.serial_no', like));
    }
    const total = Number((await db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('al.id').as('found')))[0]?.count ?? 0);
    const rows = (await query.clone().select(
      'al.id', 'a.id as asset_id', 'a.name as asset_name', 'c.name as category_name', 'i.serial_no', 'al.employee_id', db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id', 'e.photo_url',
      db.raw("to_char(al.assigned_at, 'YYYY-MM-DD') as assigned_at"), db.raw("to_char(al.returned_at, 'YYYY-MM-DD') as returned_at"), 'rt.return_condition',
    ).orderBy('al.assigned_at', 'desc').orderBy('al.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page)) as unknown as RawHistory[];
    return {
      total,
      rows: rows.map((row) => ({
        id: row.id, asset_id: row.asset_id, asset_name: row.asset_name, category_name: row.category_name, serial_no: row.serial_no,
        employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
        assigned_at: row.assigned_at, returned_at: row.returned_at, return_condition: row.return_condition,
      })),
    };
  },
};
