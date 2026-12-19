import { db } from '../../config/database.js';
import type { LeaveTypeInput, LeaveTypeQuery } from '../../validators/leave/leave.configuration.validator.js';
import type { LeaveTypeRow } from '../../types/leave/leave.types.js';

const COLUMNS = ['id', 'name', 'payment', 'total_days', 'require_approval', 'require_attachment', 'exclude_company_leaves', 'exclude_holidays', 'max_days_per_request',
  'reset_period', 'reset_month', 'reset_day', 'carryforward', 'carryforward_max', 'carryforward_expire_months', 'description', 'is_active', 'created_at', 'updated_at',
  'max_days_per_month', 'allow_half_day', 'min_notice_days', 'eligible_gender', 'min_service_months', 'attachment_after_days'];

type RawLeaveType = Omit<LeaveTypeRow, 'total_days' | 'max_days_per_request' | 'carryforward_max' | 'max_days_per_month' | 'attachment_after_days'>
  & { total_days: string; max_days_per_request: string | null; carryforward_max: string | null; max_days_per_month: string | null; attachment_after_days: string | null };
const toNumber = (value: string | null) => (value === null ? null : Number(value));
/** Postgres returns decimals as strings; the API speaks numbers. */
const shape = (row: RawLeaveType): LeaveTypeRow => ({
  ...row, total_days: Number(row.total_days), max_days_per_request: toNumber(row.max_days_per_request), carryforward_max: toNumber(row.carryforward_max),
  max_days_per_month: toNumber(row.max_days_per_month), attachment_after_days: toNumber(row.attachment_after_days),
});

/** Leave → Leave Types. */
export const leaveTypeRepository = {
  /** The list also says how many balances and requests use each type, so making one inactive can say what keeps using it. */
  async list(filters: LeaveTypeQuery): Promise<(LeaveTypeRow & { balance_count: number; request_count: number })[]> {
    const query = db('leave_types').select(...COLUMNS,
      db.raw('(select count(*)::int from leave_balances where leave_type_id = leave_types.id) as balance_count'),
      db.raw('(select count(*)::int from leave_requests where leave_type_id = leave_types.id) as request_count'),
    ).orderBy('is_active', 'desc').orderByRaw('lower(name)');
    if (filters.search) query.whereILike('name', `%${filters.search}%`);
    if (filters.payment) query.where('payment', filters.payment);
    if (filters.is_active) query.where('is_active', filters.is_active === 'true');
    return ((await query) as (RawLeaveType & { balance_count: number; request_count: number })[]).map((row) => ({ ...shape(row), balance_count: row.balance_count, request_count: row.request_count }));
  },

  async findById(id: number): Promise<LeaveTypeRow | undefined> {
    const row = (await db('leave_types').select(COLUMNS).where({ id }).first()) as RawLeaveType | undefined;
    return row && shape(row);
  },

  /** A type with the same name (ignoring case), other than `exceptId`. */
  async nameTaken(name: string, exceptId?: number): Promise<boolean> {
    const query = db('leave_types').whereRaw('lower(name) = lower(?)', [name]);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async create(input: LeaveTypeInput, userId: number): Promise<number> {
    const [created] = await db('leave_types').insert({ ...input, created_by: userId, updated_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: LeaveTypeInput, userId: number): Promise<void> {
    await db('leave_types').where({ id }).update({ ...input, updated_by: userId, updated_at: db.fn.now() });
  },

  async setActive(id: number, isActive: boolean, userId: number): Promise<void> {
    await db('leave_types').where({ id }).update({ is_active: isActive, updated_by: userId, updated_at: db.fn.now() });
  },

  /** What still uses the type: employees holding a balance of it and requests made with it. */
  async usage(id: number): Promise<{ balances: number; requests: number }> {
    const [balances, requests] = await Promise.all([
      db('leave_balances').where({ leave_type_id: id }).count<{ count: string }>('id as count').first(),
      db('leave_requests').where({ leave_type_id: id }).count<{ count: string }>('id as count').first(),
    ]);
    return { balances: Number(balances?.count ?? 0), requests: Number(requests?.count ?? 0) };
  },

  /** Restricted periods that still allow this type (removed from their allow-list along with it), for the delete-confirmation dialog. */
  async restrictedPeriodTitles(id: number): Promise<string[]> {
    return db('restricted_period_leave_types as l').join('restricted_periods as p', 'p.id', 'l.period_id').where('l.leave_type_id', id).orderBy('p.id', 'desc').pluck('p.title');
  },

  async remove(id: number): Promise<void> {
    await db('leave_types').where({ id }).delete();
  },
};
