import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';

/** An approved request already changing an employee's shift on some of the asked days. */
export interface ShiftConflict { id: number; shift_name: string | null; requested_date: string; requested_till: string | null; is_permanent: boolean; own: boolean }
import type { ShiftRequest, ShiftRequestComment, MyShift } from '../../types/employee/employee.shiftRequest.types.js';
import type { ShiftRequestQuery } from '../../validators/employee/employee.shiftRequest.validator.js';

const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const WORK_FILTERS = ['company_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;

/** A person as JSON: name, badge, photo, department and job position. */
const person = (employeeAlias: string, departmentAlias: string, positionAlias: string) =>
  `json_build_object('id', ${employeeAlias}.id, 'name', ${NAME(employeeAlias)}, 'badge_id', ${employeeAlias}.badge_id, 'photo_url', ${employeeAlias}.photo_url, 'is_active', ${employeeAlias}.is_active, 'department', ${departmentAlias}.name, 'job_position', ${positionAlias}.name)`;

const base = () => db('shift_requests as r')
  .join('employees as e', 'e.id', 'r.employee_id')
  .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
  .leftJoin('departments as d', 'd.id', 'w.department_id')
  .leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
  .join('shifts as s', 's.id', 'r.shift_id')
  .leftJoin('shifts as ps', 'ps.id', 'r.previous_shift_id')
  .leftJoin('employees as pe', 'pe.id', 'r.reallocate_to')
  .leftJoin('employee_work_info as pw', 'pw.employee_id', 'pe.id')
  .leftJoin('departments as pd', 'pd.id', 'pw.department_id')
  .leftJoin('job_positions as pj', 'pj.id', 'pw.job_position_id')
  .leftJoin('users as du', 'du.id', 'r.decided_by')
  .leftJoin('users as cu', 'cu.id', 'r.created_by');

const COLUMNS = [
  'r.id', db.raw(`${person('e', 'd', 'j')} as employee`), 'r.shift_id', 's.name as shift_name', 'r.previous_shift_id',
  'ps.name as previous_shift_name', db.raw("to_char(r.requested_date, 'YYYY-MM-DD') as requested_date"),
  db.raw("to_char(r.requested_till, 'YYYY-MM-DD') as requested_till"), 'r.is_permanent',
  db.raw(`case when pe.id is null then null else ${person('pe', 'pd', 'pj')} end as reallocate`),
  'r.partner_previous_shift_id', 'r.partner_response', 'r.description', 'r.status', 'r.expired', 'r.applied', 'r.reverted',
  'du.full_name as decided_by_name', 'r.decided_at', 'cu.full_name as created_by_name', 'r.created_at',
  db.raw('(select c.comment from shift_request_comments c where c.request_id = r.id order by c.id desc limit 1) as latest_comment'),
  db.raw('(select count(*)::int from shift_request_comments c where c.request_id = r.id) as comment_count'),
];

/**
 * Rows the viewer sees: the employee is within the view scope, or (swap) the viewer is the partner.
 * Below "all" scope (e.g. a reporting manager), someone else's swap shows only once it reaches an approver: the
 * partner said Available, or an approver (e.g. HR) already decided it. Swaps the partner declined, or that expired
 * while waiting for the partner, never reached the manager and stay between the requester and the partner.
 */
function visible(queryBuilder: Knex.QueryBuilder, ctx: ScopeCtx) {
  return queryBuilder.where((condition) => {
    if (ctx.scope === 'all') condition.whereRaw('true');
    else {
      condition.whereIn('r.employee_id', applyEmployeeScope(db('employees as se').select('se.id'), 'se.id', ctx)).where((currentCondition) => {
        currentCondition.whereNull('r.reallocate_to').orWhere('r.partner_response', 'available').orWhereNotNull('r.decided_by');
        if (ctx.employeeId) currentCondition.orWhere('r.employee_id', ctx.employeeId);
      });
    }
    if (ctx.employeeId) condition.orWhere('r.reallocate_to', ctx.employeeId);
  });
}

/** Employee → Requests → Shift Requests and Shift Allocations (swaps). */
export const shiftRequestRepository = {
  transaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => db.transaction(callback),

  async list(filters: ShiftRequestQuery, ctx: ScopeCtx): Promise<ShiftRequest[]> {
    const queryBuilder = visible(base().select(...COLUMNS), ctx);
    queryBuilder.where((condition) => (filters.tab === 'allocations' ? condition.whereNotNull('r.reallocate_to') : condition.whereNull('r.reallocate_to')));
    const currentEmployeeId = ctx.employeeId;
    if (filters.view === 'mine') queryBuilder.where('r.employee_id', currentEmployeeId ?? 0);
    if (filters.view === 'received') queryBuilder.where('r.reallocate_to', currentEmployeeId ?? 0);
    if (filters.view === 'team' && currentEmployeeId) queryBuilder.whereNot('r.employee_id', currentEmployeeId).where((condition) => condition.whereNull('r.reallocate_to').orWhereNot('r.reallocate_to', currentEmployeeId));
    if (filters.search) {
      const like = `%${filters.search}%`;
      queryBuilder.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like).orWhereILike('s.name', like)
        .orWhereILike('ps.name', like).orWhereILike('r.description', like).orWhereRaw(`${NAME('pe')} ilike ?`, [like]));
    }
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      queryBuilder.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    // Swaps involve two people: the employee's own profile lists the ones they asked for and the ones asked of them.
    if (filters.employee_id) queryBuilder.where((condition) => (filters.tab === 'allocations' ? condition.where('r.employee_id', filters.employee_id!).orWhere('r.reallocate_to', filters.employee_id!) : condition.where('r.employee_id', filters.employee_id!)));
    for (const filterKey of WORK_FILTERS) if (filters[filterKey]) queryBuilder.where(`w.${filterKey}`, filters[filterKey]!);
    if (filters.gender) queryBuilder.where('e.gender', filters.gender);
    if (filters.is_active) queryBuilder.where('e.is_active', filters.is_active === 'true');
    if (filters.requested_shift_id) queryBuilder.where('r.shift_id', filters.requested_shift_id);
    if (filters.previous_shift_id) queryBuilder.where('r.previous_shift_id', filters.previous_shift_id);
    if (filters.requested_date) queryBuilder.where('r.requested_date', filters.requested_date);
    if (filters.date_from) queryBuilder.where('r.requested_date', '>=', filters.date_from);
    if (filters.date_to) queryBuilder.where('r.requested_date', '<=', filters.date_to);
    if (filters.status) queryBuilder.where('r.status', filters.status);
    if (filters.ids) queryBuilder.whereIn('r.id', filters.ids.split(',').map(Number));
    const sortCol = { employee: db.raw(NAME('e')), requested_date: 'r.requested_date', requested_till: 'r.requested_till', created: 'r.id' }[filters.sort];
    return queryBuilder.orderBy([{ column: sortCol as string, order: filters.order }, { column: 'r.id', order: 'desc' }]);
  },

  async findById(id: number, ctx: ScopeCtx): Promise<ShiftRequest | undefined> {
    return visible(base().where('r.id', id), ctx).first(...COLUMNS);
  },

  /** Raw row (unscoped) for checks and the apply / revert job. */
  async raw(id: number, trx: Knex = db) {
    return trx('shift_requests').where({ id }).first();
  },

  /** The ids among `ids` within the scope. */
  async inScope(ids: number[], ctx: ScopeCtx): Promise<Set<number>> {
    if (!ids.length) return new Set();
    if (ctx.scope === 'all') return new Set(ids);
    return new Set((await applyEmployeeScope(db('employees as e').whereIn('e.id', [...new Set(ids)]), 'e.id', ctx).pluck('e.id')) as number[]);
  },

  async employee(id: number): Promise<{ id: number; name: string; is_active: boolean; shift_id: number | null; reporting_manager_id: number | null } | undefined> {
    return db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.id', id)
      .first('e.id', db.raw(`${NAME('e')} as name`), 'e.is_active', 'w.shift_id', 'w.reporting_manager_id');
  },

  async shiftExists(id: number) {
    return !!(await db('shifts').where({ id }).first('id'));
  },

  /**
   * An approved request that already changes the employee's shift on some day of [from, till] (till null =
   * open-ended): one they asked for, or a swap they are the partner of. A permanent request stops counting once
   * applied — from then on its shift is simply the employee's shift. Returns the first such request, or undefined.
   */
  async conflict(employeeId: number, from: string, till: string | null, exceptId?: number, trx: Knex = db): Promise<ShiftConflict | undefined> {
    const queryBuilder = trx('shift_requests as r')
      .joinRaw('left join shifts as s on s.id = case when r.employee_id = ? then r.shift_id else r.previous_shift_id end', [employeeId])
      .where('r.status', 'approved').whereNot((condition) => condition.where({ 'r.is_permanent': true, 'r.applied': true }))
      .where((condition) => condition.where('r.employee_id', employeeId).orWhere('r.reallocate_to', employeeId))
      .whereRaw('daterange(r.requested_date, r.requested_till, \'[]\') && daterange(?::date, ?::date, \'[]\')', [from, till])
      .orderBy('r.requested_date');
    if (exceptId) queryBuilder.whereNot('r.id', exceptId);
    return queryBuilder.first('r.id', 's.name as shift_name', 'r.requested_date', 'r.requested_till', 'r.is_permanent', trx.raw('r.employee_id = ? as own', [employeeId]));
  },

  async create(row: Record<string, unknown>): Promise<number> {
    const [inserted] = await db('shift_requests').insert(row).returning('id');
    return (inserted as { id: number }).id;
  },

  async update(id: number, row: Record<string, unknown>, trx: Knex = db) {
    await trx('shift_requests').where({ id }).update({ ...row, updated_at: trx.fn.now() });
  },

  async remove(ids: number[]) {
    return db('shift_requests').whereIn('id', ids).del();
  },

  /** Sets the employee's shift in their work info (creates the row when missing). */
  async setShift(employeeId: number, shiftId: number | null, trx: Knex) {
    const queryBuilder = await trx('employee_work_info').where({ employee_id: employeeId }).update({ shift_id: shiftId, updated_at: trx.fn.now() });
    if (!queryBuilder) await trx('employee_work_info').insert({ employee_id: employeeId, shift_id: shiftId });
  },

  /** The employee's shift now, and the temporary change (theirs or a swap they are in) running today, if any. */
  async myShift(employeeId: number, today: string): Promise<MyShift> {
    const now = await db('employee_work_info as w').leftJoin('shifts as s', 's.id', 'w.shift_id').where('w.employee_id', employeeId).first('s.name');
    const temp = await db('shift_requests as r')
      .joinRaw('left join shifts as b on b.id = case when r.employee_id = ? then r.previous_shift_id else r.partner_previous_shift_id end', [employeeId])
      .where({ 'r.status': 'approved', 'r.applied': true, 'r.reverted': false, 'r.is_permanent': false })
      .where((condition) => condition.where('r.employee_id', employeeId).orWhere('r.reallocate_to', employeeId))
      .where('r.requested_date', '<=', today).where('r.requested_till', '>=', today)
      .orderBy('r.requested_till').first('r.requested_till', 'b.name as back_to');
    return { shift_name: now?.name ?? null, till: temp?.requested_till ?? null, back_to: temp?.back_to ?? null };
  },

  async currentShift(employeeId: number, trx: Knex): Promise<number | null> {
    return (await trx('employee_work_info').where({ employee_id: employeeId }).first('shift_id'))?.shift_id ?? null;
  },

  /** Approved requests due today (`applied` false) and temporary ones past their till date (to revert). */
  async due(today: string) {
    const [apply, revert] = await Promise.all([
      // Archived employees (or swap partners) are skipped: their shift is left as it is.
      db('shift_requests as r').join('employees as e', 'e.id', 'r.employee_id').leftJoin('employees as pe', 'pe.id', 'r.reallocate_to')
        .where({ 'r.status': 'approved', 'r.applied': false, 'e.is_active': true }).where((condition) => condition.whereNull('pe.id').orWhere('pe.is_active', true))
        .where('r.requested_date', '<=', today).where((condition) => condition.where('r.is_permanent', true).orWhere('r.requested_till', '>=', today))
        .orderBy('r.requested_date').pluck('r.id'),
      db('shift_requests').where({ status: 'approved', applied: true, reverted: false, is_permanent: false }).where('requested_till', '<', today).pluck('id'),
    ]);
    return { apply: apply as number[], revert: revert as number[] };
  },

  /**
   * Closes pending requests that can no longer take effect: a temporary one past its till date, a permanent one past
   * its start date. A request entered with a past date (allowed for Super Admin) gets until the end of the day it was made.
   */
  async expire(today: string): Promise<number[]> {
    return db('shift_requests').where({ status: 'requested' })
      .whereRaw("greatest(case when is_permanent then requested_date else requested_till end, created_at::date) < ?", [today])
      .update({ status: 'canceled', expired: true, decided_by: null, decided_at: db.fn.now(), updated_at: db.fn.now() }).returning('id')
      .then((rows: { id: number }[]) => rows.map((row) => row.id));
  },

  async comments(requestId: number, userId: number): Promise<ShiftRequestComment[]> {
    return db('shift_request_comments as c').leftJoin('users as u', 'u.id', 'c.user_id').where('c.request_id', requestId).orderBy('c.id', 'desc')
      .select('c.id', 'c.comment', 'u.full_name as user_name', 'c.created_at', db.raw('coalesce(c.user_id = ?, false) as mine', [userId]));
  },

  async addComment(requestId: number, userId: number, comment: string) {
    await db('shift_request_comments').insert({ request_id: requestId, user_id: userId, comment });
  },

  /** Form data: employees the create scope reaches, active employees with a shift and a manager (swap partners: same manager) and the shifts. */
  async options(ctx: ScopeCtx) {
    const emp = () => db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true).orderByRaw(NAME('e'));
    const cols = ['e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url', 'w.shift_id', 'w.reporting_manager_id', 'w.department_id', 'w.job_position_id',
      'w.company_id', 'w.work_type_id', 'w.employee_type_id', 'w.job_role_id', db.raw("to_char(w.date_joining, 'YYYY-MM-DD') as date_joining")];
    const [employees, partners, shifts] = await Promise.all([
      applyEmployeeScope(emp(), 'e.id', ctx).select(...cols),
      emp().whereNotNull('w.shift_id').whereNotNull('w.reporting_manager_id')
        .select('e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url', 'w.shift_id', 'w.reporting_manager_id'),
      db('shifts').orderBy('name').select('id', 'name'),
    ]);
    return { employees, partners, shifts };
  },
};
