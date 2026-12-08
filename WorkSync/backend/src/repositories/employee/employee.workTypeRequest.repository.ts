import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { MyWorkType, WorkTypeRequest, WorkTypeRequestComment } from '../../types/employee/employee.workTypeRequest.types.js';
import type { WorkTypeRequestQuery } from '../../validators/employee/employee.workTypeRequest.validator.js';

/** An approved request already changing an employee's work type on some of the asked days. */
export interface WorkTypeConflict { id: number; work_type_name: string | null; requested_date: string; requested_till: string | null; is_permanent: boolean }

const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const WORK_FILTERS = ['company_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;
const PERSON = `json_build_object('id', e.id, 'name', ${NAME('e')}, 'badge_id', e.badge_id, 'photo_url', e.photo_url, 'is_active', e.is_active, 'department', d.name, 'job_position', j.name)`;

const base = () => db('work_type_requests as r')
  .join('employees as e', 'e.id', 'r.employee_id')
  .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
  .leftJoin('departments as d', 'd.id', 'w.department_id')
  .leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
  .join('work_types as t', 't.id', 'r.work_type_id')
  .leftJoin('work_types as pt', 'pt.id', 'r.previous_work_type_id')
  .leftJoin('users as du', 'du.id', 'r.decided_by')
  .leftJoin('users as cu', 'cu.id', 'r.created_by');

const COLUMNS = [
  'r.id', db.raw(`${PERSON} as employee`), 'r.work_type_id', 't.name as work_type_name', 'r.previous_work_type_id',
  'pt.name as previous_work_type_name', db.raw("to_char(r.requested_date, 'YYYY-MM-DD') as requested_date"),
  db.raw("to_char(r.requested_till, 'YYYY-MM-DD') as requested_till"), 'r.is_permanent', 'r.description', 'r.status', 'r.expired',
  'r.applied', 'r.reverted', 'du.full_name as decided_by_name', 'r.decided_at', 'cu.full_name as created_by_name', 'r.created_at',
  db.raw('(select c.comment from work_type_request_comments c where c.request_id = r.id order by c.id desc limit 1) as latest_comment'),
  db.raw('(select count(*)::int from work_type_request_comments c where c.request_id = r.id) as comment_count'),
];

/** Rows the viewer sees: requests of employees within the view scope (own / direct reports / all). */
const visible = (queryBuilder: Knex.QueryBuilder, ctx: ScopeCtx) =>
  (ctx.scope === 'all' ? queryBuilder : queryBuilder.whereIn('r.employee_id', applyEmployeeScope(db('employees as se').select('se.id'), 'se.id', ctx)));

/** Employee → Requests → Work Type Requests. */
export const workTypeRequestRepository = {
  transaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => db.transaction(callback),

  async list(filters: WorkTypeRequestQuery, ctx: ScopeCtx): Promise<WorkTypeRequest[]> {
    const queryBuilder = visible(base().select(...COLUMNS), ctx);
    const currentEmployeeId = ctx.employeeId;
    if (filters.view === 'mine') queryBuilder.where('r.employee_id', currentEmployeeId ?? 0);
    if (filters.view === 'team' && currentEmployeeId) queryBuilder.whereNot('r.employee_id', currentEmployeeId);
    if (filters.search) {
      const like = `%${filters.search}%`;
      queryBuilder.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like).orWhereILike('t.name', like)
        .orWhereILike('pt.name', like).orWhereILike('r.description', like));
    }
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      queryBuilder.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.employee_id) queryBuilder.where('r.employee_id', filters.employee_id);
    for (const filterKey of WORK_FILTERS) if (filters[filterKey]) queryBuilder.where(`w.${filterKey}`, filters[filterKey]!);
    if (filters.gender) queryBuilder.where('e.gender', filters.gender);
    if (filters.is_active) queryBuilder.where('e.is_active', filters.is_active === 'true');
    if (filters.requested_work_type_id) queryBuilder.where('r.work_type_id', filters.requested_work_type_id);
    if (filters.previous_work_type_id) queryBuilder.where('r.previous_work_type_id', filters.previous_work_type_id);
    if (filters.requested_date) queryBuilder.where('r.requested_date', filters.requested_date);
    if (filters.date_from) queryBuilder.where('r.requested_date', '>=', filters.date_from);
    if (filters.date_to) queryBuilder.where('r.requested_date', '<=', filters.date_to);
    if (filters.status) queryBuilder.where('r.status', filters.status);
    if (filters.ids) queryBuilder.whereIn('r.id', filters.ids.split(',').map(Number));
    const sortCol = { employee: db.raw(NAME('e')), requested_date: 'r.requested_date', requested_till: 'r.requested_till', created: 'r.id' }[filters.sort];
    return queryBuilder.orderBy([{ column: sortCol as string, order: filters.order }, { column: 'r.id', order: 'desc' }]);
  },

  async findById(id: number, ctx: ScopeCtx): Promise<WorkTypeRequest | undefined> {
    return visible(base().where('r.id', id), ctx).first(...COLUMNS);
  },

  /** Raw row (unscoped) for checks and the apply / revert job. */
  async raw(id: number, trx: Knex = db) {
    return trx('work_type_requests').where({ id }).first();
  },

  /** The ids among `ids` within the scope. */
  async inScope(ids: number[], ctx: ScopeCtx): Promise<Set<number>> {
    if (!ids.length) return new Set();
    if (ctx.scope === 'all') return new Set(ids);
    return new Set((await applyEmployeeScope(db('employees as e').whereIn('e.id', [...new Set(ids)]), 'e.id', ctx).pluck('e.id')) as number[]);
  },

  async employee(id: number): Promise<{ id: number; name: string; is_active: boolean; work_type_id: number | null } | undefined> {
    return db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.id', id)
      .first('e.id', db.raw(`${NAME('e')} as name`), 'e.is_active', 'w.work_type_id');
  },

  async workTypeExists(id: number) {
    return !!(await db('work_types').where({ id }).first('id'));
  },

  /**
   * An approved request that already changes the employee's work type on some day of [from, till] (till null =
   * open-ended). A permanent request stops counting once applied: from then on it is simply their work type.
   */
  async conflict(employeeId: number, from: string, till: string | null, exceptId?: number, trx: Knex = db): Promise<WorkTypeConflict | undefined> {
    const queryBuilder = trx('work_type_requests as r').leftJoin('work_types as t', 't.id', 'r.work_type_id')
      .where({ 'r.employee_id': employeeId, 'r.status': 'approved' }).whereNot((condition) => condition.where({ 'r.is_permanent': true, 'r.applied': true }))
      .whereRaw('daterange(r.requested_date, r.requested_till, \'[]\') && daterange(?::date, ?::date, \'[]\')', [from, till])
      .orderBy('r.requested_date');
    if (exceptId) queryBuilder.whereNot('r.id', exceptId);
    return queryBuilder.first('r.id', 't.name as work_type_name', trx.raw("to_char(r.requested_date, 'YYYY-MM-DD') as requested_date"),
      trx.raw("to_char(r.requested_till, 'YYYY-MM-DD') as requested_till"), 'r.is_permanent');
  },

  async create(row: Record<string, unknown>): Promise<number> {
    const [inserted] = await db('work_type_requests').insert(row).returning('id');
    return (inserted as { id: number }).id;
  },

  async update(id: number, row: Record<string, unknown>, trx: Knex = db) {
    await trx('work_type_requests').where({ id }).update({ ...row, updated_at: trx.fn.now() });
  },

  async remove(ids: number[]) {
    return db('work_type_requests').whereIn('id', ids).del();
  },

  /** "Your work type" badge: the current work type and, while a temporary change runs, its till date and the work type after it. */
  async myWorkType(employeeId: number, today: string): Promise<MyWorkType> {
    const now = await db('employee_work_info as w').leftJoin('work_types as t', 't.id', 'w.work_type_id').where('w.employee_id', employeeId).first('t.name');
    const temp = await db('work_type_requests as r').leftJoin('work_types as b', 'b.id', 'r.previous_work_type_id')
      .where({ 'r.employee_id': employeeId, 'r.status': 'approved', 'r.applied': true, 'r.reverted': false, 'r.is_permanent': false })
      .where('r.requested_date', '<=', today).where('r.requested_till', '>=', today)
      .orderBy('r.requested_till').first(db.raw("to_char(r.requested_till, 'YYYY-MM-DD') as requested_till"), 'b.name as back_to');
    return { work_type_name: now?.name ?? null, till: temp?.requested_till ?? null, back_to: temp?.back_to ?? null };
  },

  /** The employee's work type right now (employee_work_info is the source of truth). */
  async currentWorkType(employeeId: number, trx: Knex = db): Promise<number | null> {
    return (await trx('employee_work_info').where({ employee_id: employeeId }).first('work_type_id'))?.work_type_id ?? null;
  },

  /** Sets the employee's work type in their work info (creates the row when missing). */
  async setWorkType(employeeId: number, workTypeId: number | null, trx: Knex) {
    const queryBuilder = await trx('employee_work_info').where({ employee_id: employeeId }).update({ work_type_id: workTypeId, updated_at: trx.fn.now() });
    if (!queryBuilder) await trx('employee_work_info').insert({ employee_id: employeeId, work_type_id: workTypeId });
  },

  /** Approved requests due today (`applied` false) and temporary ones past their till date (to revert). */
  async due(today: string) {
    const [apply, revert] = await Promise.all([
      // Archived employees are skipped: their work type is left as it is.
      db('work_type_requests as r').join('employees as e', 'e.id', 'r.employee_id')
        .where({ 'r.status': 'approved', 'r.applied': false, 'e.is_active': true })
        .where('r.requested_date', '<=', today).where((condition) => condition.where('r.is_permanent', true).orWhere('r.requested_till', '>=', today))
        .orderBy('r.requested_date').pluck('r.id'),
      db('work_type_requests').where({ status: 'approved', applied: true, reverted: false, is_permanent: false }).where('requested_till', '<', today).pluck('id'),
    ]);
    return { apply: apply as number[], revert: revert as number[] };
  },

  /**
   * Closes pending requests that can no longer take effect: a temporary one past its till date, a permanent one past
   * its start date. A request entered with a past date (allowed for Super Admin) gets until the end of the day it was made.
   */
  async expire(today: string): Promise<number[]> {
    return db('work_type_requests').where({ status: 'requested' })
      .whereRaw('greatest(case when is_permanent then requested_date else requested_till end, created_at::date) < ?', [today])
      .update({ status: 'canceled', expired: true, decided_by: null, decided_at: db.fn.now(), updated_at: db.fn.now() }).returning('id')
      .then((rows: { id: number }[]) => rows.map((row) => row.id));
  },

  async comments(requestId: number, userId: number): Promise<WorkTypeRequestComment[]> {
    return db('work_type_request_comments as c').leftJoin('users as u', 'u.id', 'c.user_id').where('c.request_id', requestId).orderBy('c.id', 'desc')
      .select('c.id', 'c.comment', 'u.full_name as user_name', 'c.created_at', db.raw('coalesce(c.user_id = ?, false) as mine', [userId]));
  },

  async addComment(requestId: number, userId: number, comment: string) {
    await db('work_type_request_comments').insert({ request_id: requestId, user_id: userId, comment });
  },

  /** Form data: active employees the create scope reaches (with their current work type) and the work types. */
  async options(ctx: ScopeCtx) {
    const emp = db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true).orderByRaw(NAME('e'));
    const cols = ['e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url', 'w.work_type_id', 'w.shift_id', 'w.reporting_manager_id',
      'w.department_id', 'w.job_position_id', 'w.company_id', 'w.employee_type_id', 'w.job_role_id', db.raw("to_char(w.date_joining, 'YYYY-MM-DD') as date_joining")];
    const [employees, workTypes] = await Promise.all([
      applyEmployeeScope(emp, 'e.id', ctx).select(...cols),
      db('work_types').orderBy('name').select('id', 'name'),
    ]);
    return { employees, workTypes };
  },
};
