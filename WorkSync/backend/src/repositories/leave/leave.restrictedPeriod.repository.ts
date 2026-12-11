import { db } from '../../config/database.js';
import type { RestrictedPeriodRow } from '../../types/leave/leave.types.js';
import type { RestrictedPeriodInput, RestrictedPeriodQuery } from '../../validators/leave/leave.configuration.validator.js';

const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
type Named = { period_id: number; id: number; name: string };

/** Leave → Restricted Leave Periods (with who it applies to and which leave types stay allowed). */
export const restrictedPeriodRepository = {
  async list(filters: RestrictedPeriodQuery): Promise<RestrictedPeriodRow[]> {
    const query = db('restricted_periods as p').select('p.id', 'p.title', DATE('p.start_date', 'start_date'), DATE('p.end_date', 'end_date'), 'p.description')
      .orderBy('p.start_date', 'desc').orderBy('p.id', 'desc');
    if (filters.search) query.whereILike('p.title', `%${filters.search}%`);
    if (filters.year) query.whereRaw('extract(year from p.start_date) <= ? and extract(year from p.end_date) >= ?', [filters.year, filters.year]);
    const periods = (await query) as Pick<RestrictedPeriodRow, 'id' | 'title' | 'start_date' | 'end_date' | 'description'>[];
    return this.withLinks(periods);
  },

  async findById(id: number): Promise<RestrictedPeriodRow | undefined> {
    const period = await db('restricted_periods as p').select('p.id', 'p.title', DATE('p.start_date', 'start_date'), DATE('p.end_date', 'end_date'), 'p.description').where('p.id', id).first();
    return period ? (await this.withLinks([period]))[0] : undefined;
  },

  async withLinks(periods: Pick<RestrictedPeriodRow, 'id' | 'title' | 'start_date' | 'end_date' | 'description'>[]): Promise<RestrictedPeriodRow[]> {
    if (!periods.length) return [];
    const periodIds = periods.map((period) => period.id);
    const [departments, positions, leaveTypes] = await Promise.all([
      db('restricted_period_departments as l').join('departments as d', 'd.id', 'l.department_id').whereIn('l.period_id', periodIds).select('l.period_id', 'd.id', 'd.name') as unknown as Promise<Named[]>,
      db('restricted_period_job_positions as l').join('job_positions as j', 'j.id', 'l.job_position_id').whereIn('l.period_id', periodIds).select('l.period_id', 'j.id', 'j.name') as unknown as Promise<Named[]>,
      db('restricted_period_leave_types as l').join('leave_types as t', 't.id', 'l.leave_type_id').whereIn('l.period_id', periodIds).select('l.period_id', 't.id', 't.name') as unknown as Promise<Named[]>,
    ]);
    const of = (links: Named[], periodId: number) => links.filter((link) => link.period_id === periodId).sort((first, second) => first.name.localeCompare(second.name));
    return periods.map((period) => ({
      ...period,
      department_ids: of(departments, period.id).map((link) => link.id), department_names: of(departments, period.id).map((link) => link.name),
      job_position_ids: of(positions, period.id).map((link) => link.id), job_position_names: of(positions, period.id).map((link) => link.name),
      allowed_leave_type_ids: of(leaveTypes, period.id).map((link) => link.id), allowed_leave_type_names: of(leaveTypes, period.id).map((link) => link.name),
    }));
  },

  async missing(table: 'departments' | 'job_positions' | 'leave_types', ids: number[]): Promise<number[]> {
    if (!ids.length) return [];
    const found = new Set((await db(table).whereIn('id', ids).pluck('id')) as number[]);
    return ids.filter((id) => !found.has(id));
  },

  async save(input: RestrictedPeriodInput, userId: number, id?: number): Promise<number> {
    return db.transaction(async (trx) => {
      const columns = { title: input.title, start_date: input.start_date, end_date: input.end_date, description: input.description, updated_by: userId };
      let periodId = id;
      if (periodId) await trx('restricted_periods').where({ id: periodId }).update({ ...columns, updated_at: trx.fn.now() });
      else [{ id: periodId }] = await trx('restricted_periods').insert({ ...columns, created_by: userId }).returning('id');
      await Promise.all(['restricted_period_departments', 'restricted_period_job_positions', 'restricted_period_leave_types'].map((table) => trx(table).where({ period_id: periodId }).delete()));
      if (input.department_ids.length) await trx('restricted_period_departments').insert(input.department_ids.map((departmentId) => ({ period_id: periodId, department_id: departmentId })));
      if (input.job_position_ids.length) await trx('restricted_period_job_positions').insert(input.job_position_ids.map((jobPositionId) => ({ period_id: periodId, job_position_id: jobPositionId })));
      if (input.allowed_leave_type_ids.length) await trx('restricted_period_leave_types').insert(input.allowed_leave_type_ids.map((leaveTypeId) => ({ period_id: periodId, leave_type_id: leaveTypeId })));
      return periodId as number;
    });
  },

  async remove(id: number): Promise<void> {
    await db('restricted_periods').where({ id }).delete();
  },
};
