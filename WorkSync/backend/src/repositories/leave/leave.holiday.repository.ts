import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { HolidayDetail, HolidayRow } from '../../types/leave/leave.types.js';
import type { HolidayInput, HolidayQuery } from '../../validators/leave/leave.configuration.validator.js';

const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
const SELECT = (query: Knex.QueryBuilder) => query
  .leftJoin('companies as c', 'c.id', 'h.company_id')
  .select('h.id', 'h.name', DATE('h.start_date', 'start_date'), DATE('h.end_date', 'end_date'), 'h.is_recurring', 'h.is_for_all', 'h.company_id', 'c.name as company_name', 'h.description',
    db.raw('(h.end_date - h.start_date + 1)::int as days'), db.raw('(select count(*)::int from holiday_audiences a where a.holiday_id = h.id) as audience_count'));

/** Leave → Holidays. */
export const holidayRepository = {
  /** Holidays newest first; with a year, those whose dates touch it (a recurring holiday repeats every year, so it always counts). */
  async list(filters: HolidayQuery): Promise<HolidayRow[]> {
    const query = SELECT(db('holidays as h')).orderBy('h.start_date', 'desc').orderBy('h.id', 'desc');
    if (filters.search) query.whereILike('h.name', `%${filters.search}%`);
    const { year } = filters;
    if (year) {
      query.where((condition) => condition.where('h.is_recurring', true)
        .orWhereRaw('extract(year from h.start_date) <= ? and extract(year from h.end_date) >= ?', [year, year]));
    }
    return query as unknown as HolidayRow[];
  },

  async findById(id: number): Promise<HolidayDetail | undefined> {
    const row = (await SELECT(db('holidays as h')).where('h.id', id).first()) as HolidayRow | undefined;
    if (!row) return undefined;
    const audience = await db('holiday_audiences').where({ holiday_id: id }).select('department_id', 'job_position_id', 'employee_id');
    const pick = (field: 'department_id' | 'job_position_id' | 'employee_id') => audience.map((entry) => entry[field] as number | null).filter((value): value is number => value !== null);
    return { ...row, department_ids: pick('department_id'), job_position_ids: pick('job_position_id'), employee_ids: pick('employee_id') };
  },

  async nameTaken(name: string, startDate: string, exceptId?: number): Promise<boolean> {
    const query = db('holidays').whereRaw('lower(name) = lower(?)', [name]).where('start_date', startDate);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  /** Ids that do not exist (active employees only), so a bad pick is reported instead of failing on a foreign key. */
  async missing(table: 'employees' | 'departments' | 'job_positions' | 'companies', ids: number[]): Promise<number[]> {
    if (!ids.length) return [];
    const query = db(table).whereIn('id', ids);
    if (table === 'employees') query.where('is_active', true);
    const found = new Set((await query.pluck('id')) as number[]);
    return ids.filter((id) => !found.has(id));
  },

  async save(input: HolidayInput, userId: number, id?: number): Promise<number> {
    return db.transaction(async (trx) => {
      const columns = {
        name: input.name, start_date: input.start_date, end_date: input.end_date, is_recurring: input.is_recurring, is_for_all: input.is_for_all,
        company_id: input.company_id, description: input.description, updated_by: userId,
      };
      let holidayId = id;
      if (holidayId) await trx('holidays').where({ id: holidayId }).update({ ...columns, updated_at: trx.fn.now() });
      else [{ id: holidayId }] = await trx('holidays').insert({ ...columns, created_by: userId }).returning('id');
      await trx('holiday_audiences').where({ holiday_id: holidayId }).delete();
      const audience = [
        ...input.department_ids.map((departmentId) => ({ holiday_id: holidayId, department_id: departmentId })),
        ...input.job_position_ids.map((jobPositionId) => ({ holiday_id: holidayId, job_position_id: jobPositionId })),
        ...input.employee_ids.map((employeeId) => ({ holiday_id: holidayId, employee_id: employeeId })),
      ];
      if (audience.length) await trx('holiday_audiences').insert(audience);
      return holidayId as number;
    });
  },

  async remove(id: number): Promise<void> {
    await db('holidays').where({ id }).delete();
  },
};
