import { db } from '../../config/database.js';
import type { CompanyLeaveRow } from '../../types/leave/leave.types.js';
import type { CompanyLeaveInput } from '../../validators/leave/leave.configuration.validator.js';

/** Leave → Company Leaves (weekly offs). */
export const companyLeaveRepository = {
  async list(): Promise<CompanyLeaveRow[]> {
    return db('company_leaves as l').leftJoin('companies as c', 'c.id', 'l.company_id')
      .select('l.id', 'l.weekday', 'l.week_of_month', 'l.company_id', 'c.name as company_name')
      .orderBy('l.weekday').orderByRaw('l.week_of_month nulls first').orderBy('l.id') as unknown as CompanyLeaveRow[];
  },

  async findById(id: number): Promise<CompanyLeaveRow | undefined> {
    return db('company_leaves as l').leftJoin('companies as c', 'c.id', 'l.company_id')
      .select('l.id', 'l.weekday', 'l.week_of_month', 'l.company_id', 'c.name as company_name').where('l.id', id).first();
  },

  /** The same rule already exists (same weekday, same week of the month, same company). */
  async exists(input: CompanyLeaveInput, exceptId?: number): Promise<boolean> {
    const query = db('company_leaves').where({ weekday: input.weekday })
      .whereRaw('coalesce(week_of_month, 0) = ?', [input.week_of_month ?? 0]).whereRaw('coalesce(company_id, 0) = ?', [input.company_id ?? 0]);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async companyExists(id: number): Promise<boolean> {
    return !!(await db('companies').where({ id }).first('id'));
  },

  async create(input: CompanyLeaveInput, userId: number): Promise<number> {
    const [created] = await db('company_leaves').insert({ ...input, created_by: userId, updated_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: CompanyLeaveInput, userId: number): Promise<void> {
    await db('company_leaves').where({ id }).update({ ...input, updated_by: userId, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('company_leaves').where({ id }).delete();
  },
};
