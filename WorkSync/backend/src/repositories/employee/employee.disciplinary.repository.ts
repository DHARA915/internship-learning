import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { DisciplinaryAction, DisciplinaryOptions } from '../../types/employee/employee.disciplinary.types.js';
import type { DisciplinaryQuery } from '../../validators/employee/employee.disciplinary.validator.js';

const NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const WORK_FILTERS = ['company_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;

/** Linked employees the viewer's scope reaches, as a JSON array ordered by name (others stay hidden). */
function employeesJson(ctx: ScopeCtx) {
  const inner = applyEmployeeScope(
    db('disciplinary_action_employees as l').join('employees as e', 'e.id', 'l.employee_id').whereRaw('l.action_id = a.id'), 'e.id', ctx,
  ).select(db.raw(`coalesce(json_agg(json_build_object('id', e.id, 'name', ${NAME}, 'badge_id', e.badge_id, 'photo_url', e.photo_url) order by ${NAME}), '[]')`));
  return db.raw('(?) as employees', [inner]);
}

const COLUMNS = [
  'a.id', 'a.action_type_id', 't.name as action_name', 't.action_type', 't.block_login', 'a.description',
  db.raw("to_char(a.start_date, 'YYYY-MM-DD') as start_date"), 'a.unit_in', 'a.days', 'a.hours',
  'a.attachment_url', 'a.attachment_name', 'a.created_at',
  // Everyone on the action, seen or not: fewer `employees` than this means some are outside the viewer's scope.
  db.raw('(select count(*)::int from disciplinary_action_employees c where c.action_id = a.id) as employee_count'),
];

/**
 * SQL: true while a login-blocking action covers the employee in `employeeColumn` (a trusted column name):
 * a dismissal from its start date on, or a suspension until its days / hours run out.
 */
export const loginBlockedSql = (employeeColumn: string) => `exists (
  select 1 from disciplinary_actions a
  join disciplinary_action_types t on t.id = a.action_type_id
  join disciplinary_action_employees l on l.action_id = a.id
  where l.employee_id = ${employeeColumn} and t.block_login and a.start_date <= current_date
    and (t.action_type = 'dismissal'
      or (a.unit_in = 'days' and current_date < a.start_date + a.days)
      or (a.unit_in = 'hours' and now() < a.start_date::timestamp + split_part(a.hours, ':', 1)::int * interval '1 hour'
        + split_part(a.hours, ':', 2)::int * interval '1 minute')))`;

/** Employee → Policies & Discipline → Disciplinary Actions. */
export const disciplinaryRepository = {
  transaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => db.transaction(callback),

  /** Actions with at least one employee inside the scope; search matches employee name / badge, action and description. */
  async list(filters: DisciplinaryQuery, ctx: ScopeCtx): Promise<DisciplinaryAction[]> {
    const queryBuilder = db('disciplinary_actions as a').join('disciplinary_action_types as t', 't.id', 'a.action_type_id').select(...COLUMNS, employeesJson(ctx));
    // An employee condition the linked employees must meet (scope, search, filters) → the action has one such employee.
    const linked = (extra: (currentQueryBuilder: Knex.QueryBuilder) => void) => queryBuilder.whereExists((currentQueryBuilder) => {
      currentQueryBuilder.from('disciplinary_action_employees as l').join('employees as e', 'e.id', 'l.employee_id')
        .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').whereRaw('l.action_id = a.id');
      applyEmployeeScope(currentQueryBuilder, 'e.id', ctx);
      extra(currentQueryBuilder);
    });
    linked(() => {});
    if (filters.search) {
      const like = `%${filters.search}%`;
      queryBuilder.where((condition) => condition.whereILike('t.name', like).orWhereILike('a.description', like).orWhereExists((currentQueryBuilder) => {
        currentQueryBuilder.from('disciplinary_action_employees as l').join('employees as e', 'e.id', 'l.employee_id').whereRaw('l.action_id = a.id')
          .where((currentCondition) => currentCondition.whereRaw(`${NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like));
        applyEmployeeScope(currentQueryBuilder, 'e.id', ctx);
      }));
    }
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      linked((currentQueryBuilder) => currentQueryBuilder.where((condition) => condition.whereRaw(`${NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like)));
    }
    if (filters.employee_id) linked((currentQueryBuilder) => currentQueryBuilder.where('e.id', filters.employee_id!));
    const work = WORK_FILTERS.filter((filter) => filters[filter]);
    if (work.length) linked((currentQueryBuilder) => work.forEach((key) => currentQueryBuilder.where(`w.${key}`, filters[key]!)));
    if (filters.action_type_id) queryBuilder.where('a.action_type_id', filters.action_type_id);
    if (filters.date_from) queryBuilder.where('a.start_date', '>=', filters.date_from);
    if (filters.date_to) queryBuilder.where('a.start_date', '<=', filters.date_to);
    const sortCol = { action: 't.name', start_date: 'a.start_date', created: 'a.id' }[filters.sort];
    return queryBuilder.orderBy([{ column: sortCol, order: filters.order }, { column: 'a.id', order: 'desc' }]);
  },

  async findById(id: number, ctx: ScopeCtx): Promise<DisciplinaryAction | undefined> {
    return db('disciplinary_actions as a').join('disciplinary_action_types as t', 't.id', 'a.action_type_id')
      .where('a.id', id).first(...COLUMNS, employeesJson(ctx));
  },

  /** Every employee on the action (unscoped; for permission checks). */
  async employeeIds(actionId: number, trx: Knex = db): Promise<number[]> {
    return (await trx('disciplinary_action_employees').where({ action_id: actionId }).pluck('employee_id')) as number[];
  },

  async actionType(id: number): Promise<{ id: number; action_type: string; block_login: boolean } | undefined> {
    return db('disciplinary_action_types').where({ id }).first('id', 'action_type', 'block_login');
  },

  /** Ids among `ids` that are not active employees. */
  async missingEmployees(ids: number[]): Promise<number[]> {
    const found = new Set<number>(await db('employees').whereIn('id', ids).where('is_active', true).pluck('id'));
    return ids.filter((index) => !found.has(index));
  },

  async create(row: Record<string, unknown>, employeeIds: number[], trx: Knex): Promise<number> {
    const [inserted] = await trx('disciplinary_actions').insert(row).returning('id');
    const id = (inserted as { id: number }).id;
    await trx('disciplinary_action_employees').insert(employeeIds.map((employee_id) => ({ action_id: id, employee_id })));
    return id;
  },

  async update(id: number, row: Record<string, unknown>, employeeIds: number[] | null, trx: Knex) {
    await trx('disciplinary_actions').where({ id }).update({ ...row, updated_at: trx.fn.now() });
    if (employeeIds) {
      await trx('disciplinary_action_employees').where({ action_id: id }).del();
      await trx('disciplinary_action_employees').insert(employeeIds.map((employee_id) => ({ action_id: id, employee_id })));
    }
  },

  async removeEmployee(actionId: number, employeeId: number) {
    return db('disciplinary_action_employees').where({ action_id: actionId, employee_id: employeeId }).del();
  },

  /** Deletes the actions; returns their attachment urls so the files can be removed. */
  async remove(ids: number[]): Promise<string[]> {
    const rows = await db('disciplinary_actions').whereIn('id', ids).del().returning('attachment_url');
    return (rows as { attachment_url: string | null }[]).map((row) => row.attachment_url).filter((url): url is string => !!url);
  },

  async attachmentAction(url: string): Promise<number | undefined> {
    return (await db('disciplinary_actions').where({ attachment_url: url }).first('id'))?.id;
  },

  async actionTypes() {
    return db('disciplinary_action_types').orderBy('name').select('id', 'name', 'action_type', 'block_login');
  },

  /** Form data: action types and the employees the create scope reaches, with their work info for the picker filters. */
  async options(ctx: ScopeCtx): Promise<DisciplinaryOptions> {
    const [actionTypes, employees] = await Promise.all([
      db('disciplinary_action_types').orderBy('name').select('id', 'name', 'action_type', 'block_login'),
      applyEmployeeScope(db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true), 'e.id', ctx)
        .orderByRaw(`${NAME}`)
        .select('e.id', db.raw(`${NAME} as name`), 'e.badge_id', 'e.photo_url', 'w.department_id', 'w.job_position_id', 'w.company_id',
          'w.work_type_id', 'w.shift_id', 'w.employee_type_id', 'w.job_role_id', db.raw("to_char(w.date_joining, 'YYYY-MM-DD') as date_joining")),
    ]);
    return { action_types: actionTypes, employees };
  },

};
