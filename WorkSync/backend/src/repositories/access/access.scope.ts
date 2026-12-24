import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';

/** Employees under `?` at any depth (and `?` itself), walking reporting managers. */
const SUBTREE = `with recursive sub as (
  select ?::int as id
  union
  select w.employee_id from employee_work_info w join sub on w.reporting_manager_id = sub.id
) select id from sub`;

/**
 * Narrows a query to the employees a scope reaches. `column` is a trusted column name that holds an employee id
 * (e.g. 'e.id' or 'c.employee_id'). Deny by default: no employee link → no rows unless the scope is "all".
 */
export function applyEmployeeScope<T extends Knex.QueryBuilder>(queryBuilder: T, column: string, ctx: ScopeCtx): T {
  if (ctx.scope === 'all') return queryBuilder;
  const currentEmployeeId = ctx.employeeId;
  if (!currentEmployeeId) return queryBuilder.whereRaw('false') as T;
  switch (ctx.scope) {
    case 'own':
      return queryBuilder.where(column, currentEmployeeId) as T;
    case 'direct_reports':
      return queryBuilder.where((condition) => condition.where(column, currentEmployeeId).orWhereIn(column, db('employee_work_info').select('employee_id').where('reporting_manager_id', currentEmployeeId))) as T;
    case 'all_reports':
      return queryBuilder.whereRaw(`${column} in (${SUBTREE})`, [currentEmployeeId]) as T;
    case 'department':
      return queryBuilder.where((condition) => condition.where(column, currentEmployeeId).orWhereRaw(
        `${column} in (select employee_id from employee_work_info where department_id = (select department_id from employee_work_info where employee_id = ?))`, [currentEmployeeId])) as T;
    case 'company':
      return queryBuilder.where((condition) => condition.where(column, currentEmployeeId).orWhereRaw(
        `${column} in (select employee_id from employee_work_info where company_id = (select company_id from employee_work_info where employee_id = ?))`, [currentEmployeeId])) as T;
    default:
      return queryBuilder.whereRaw('false') as T;
  }
}

/** True when every employee id is inside the scope. */
export async function employeesInScope(ids: number[], ctx: ScopeCtx): Promise<boolean> {
  const unique = [...new Set(ids)];
  if (!unique.length || ctx.scope === 'all') return true;
  const [row] = await applyEmployeeScope(db('employees as e').whereIn('e.id', unique), 'e.id', ctx).count<{ count: string }[]>('e.id as count');
  return Number(row?.count ?? 0) === unique.length;
}

/** The ids among `ids` that are inside the scope (for the `can` flags of a list). */
export async function employeeIdsInScope(ids: number[], ctx: ScopeCtx): Promise<Set<number>> {
  const unique = [...new Set(ids)];
  if (!unique.length || ctx.scope === 'all') return new Set(unique);
  return new Set((await applyEmployeeScope(db('employees as e').whereIn('e.id', unique), 'e.id', ctx).pluck('e.id')) as number[]);
}

/**
 * Narrows a query on `employees as e` to my own rows (`own`) or my team's, without mine (`team`); `ctx` carries the permission's scope.
 * Pages with "My ..." and a second tab for the team (Attendances, Leave Balance) use it.
 */
export function applyOwnOrTeam<T extends Knex.QueryBuilder>(queryBuilder: T, view: 'own' | 'team', ctx: ScopeCtx): T {
  if (view === 'own') return queryBuilder.where('e.id', ctx.employeeId ?? 0) as T;
  const scoped = applyEmployeeScope(queryBuilder, 'e.id', ctx);
  return (ctx.employeeId ? scoped.whereNot('e.id', ctx.employeeId) : scoped) as T;
}
