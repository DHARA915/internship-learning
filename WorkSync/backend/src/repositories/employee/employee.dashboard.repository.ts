import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';

const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
export interface Slice { name: string; value: number }
export interface Person { id: number; name: string; photo_url: string | null; job_position: string | null; department: string | null }

/** Active employees the scope reaches, with their work info joined. */
const active = (ctx: ScopeCtx) => applyEmployeeScope(
  db('employees as e').join('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true), 'e.id', ctx);

/** Employee → Dashboard: every number is limited to the employees the viewer's scope reaches. */
export const employeeDashboardRepository = {
  /** Active employees by a work-info lookup (work type, shift, department). */
  async distribution(ctx: ScopeCtx, table: string, column: string): Promise<Slice[]> {
    const rows = await active(ctx).leftJoin(`${table} as t`, 't.id', `w.${column}`).groupBy('t.name')
      .select(db.raw("coalesce(t.name, 'Not set') as name"), db.raw('count(*)::int as value')).orderBy('value', 'desc').orderBy('name');
    return rows as Slice[];
  },

  /** Employees per department split by status: one slice per department and status ("Engineering (Active)", "Engineering (Inactive)"). */
  async departmentStatus(ctx: ScopeCtx): Promise<Slice[]> {
    const rows = await applyEmployeeScope(
      db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('departments as d', 'd.id', 'w.department_id'), 'e.id', ctx)
      .groupByRaw("coalesce(d.name, 'Not set'), e.is_active")
      .select(db.raw("coalesce(d.name, 'Not set') || case when e.is_active then ' (Active)' else ' (Inactive)' end as name"), db.raw('count(*)::int as value'))
      .orderBy('value', 'desc').orderBy('name');
    return rows as Slice[];
  },

  /** Active direct reports per reporting manager (managers of anyone in scope), the 10 largest teams. */
  async perManager(ctx: ScopeCtx): Promise<Slice[]> {
    const rows = await active(ctx).join('employees as m', 'm.id', 'w.reporting_manager_id').groupBy('m.id', 'm.first_name', 'm.last_name')
      .select(db.raw(`${NAME('m')} as name`), db.raw('count(*)::int as value')).orderBy('value', 'desc').orderBy('name').limit(10);
    return rows as Slice[];
  },

  /** Headcount per department and job position (Job Position Headcount by Department). */
  async jobPositions(ctx: ScopeCtx): Promise<{ department: string; position: string; value: number }[]> {
    return active(ctx).leftJoin('departments as d', 'd.id', 'w.department_id').leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
      .groupBy('d.name', 'j.name').select(db.raw("coalesce(d.name, 'Not set') as department"), db.raw("coalesce(j.name, 'Not set') as position"), db.raw('count(*)::int as value'));
  },

  /** Hires (date joined) and leavers (archived; the archive date is when the record last changed) per month and department, last `months` months. */
  async movement(ctx: ScopeCtx, since: string): Promise<{ month: string; department: string; hires: number; leavers: number }[]> {
    const scoped = (queryBuilder: ReturnType<typeof db>) => applyEmployeeScope(queryBuilder, 'e.id', ctx);
    const base = () => scoped(db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('departments as d', 'd.id', 'w.department_id'));
    const [hires, leavers] = await Promise.all([
      base().whereNotNull('w.date_joining').where('w.date_joining', '>=', since).groupByRaw("to_char(w.date_joining, 'YYYY-MM'), d.name")
        .select(db.raw("to_char(w.date_joining, 'YYYY-MM') as month"), db.raw("coalesce(d.name, 'Not set') as department"), db.raw('count(*)::int as n')),
      base().where('e.is_active', false).where('e.updated_at', '>=', since).groupByRaw("to_char(e.updated_at, 'YYYY-MM'), d.name")
        .select(db.raw("to_char(e.updated_at, 'YYYY-MM') as month"), db.raw("coalesce(d.name, 'Not set') as department"), db.raw('count(*)::int as n')),
    ]);
    const out = new Map<string, { month: string; department: string; hires: number; leavers: number }>();
    for (const [rows, key] of [[hires, 'hires'], [leavers, 'leavers']] as const) {
      for (const currentRow of rows as { month: string; department: string; n: number }[]) {
        const id = `${currentRow.month}|${currentRow.department}`;
        const row = out.get(id) ?? { month: currentRow.month, department: currentRow.department, hires: 0, leavers: 0 };
        row[key] = currentRow.n;
        out.set(id, row);
      }
    }
    return [...out.values()];
  },

  async headcount(ctx: ScopeCtx): Promise<number> {
    const [row] = await active(ctx).count<{ count: string }[]>('e.id as count');
    return Number(row?.count ?? 0);
  },

  /** Employees who joined since `since` (newest first) and how many there are in all. */
  async newEmployees(ctx: ScopeCtx, since: string, limit: number): Promise<{ total: number; rows: (Person & { date_joining: string })[] }> {
    const queryBuilder = () => active(ctx).where('w.date_joining', '>=', since);
    const [count] = await queryBuilder().count<{ count: string }[]>('e.id as count');
    const rows = await queryBuilder().leftJoin('departments as d', 'd.id', 'w.department_id').leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
      .orderBy('w.date_joining', 'desc').orderBy('e.id', 'desc').limit(limit)
      .select('e.id', db.raw(`${NAME('e')} as name`), 'e.photo_url', 'j.name as job_position', 'd.name as department', db.raw("to_char(w.date_joining, 'YYYY-MM-DD') as date_joining"));
    return { total: Number(count?.count ?? 0), rows };
  },

  /** Approved documents that expire between `from` and `to`, soonest first. */
  async expiringDocuments(ctx: ScopeCtx, from: string, toDate: string, limit: number) {
    const queryBuilder = () => applyEmployeeScope(db('document_request_items as i').join('employees as e', 'e.id', 'i.employee_id').join('document_requests as r', 'r.id', 'i.document_request_id')
      .where('i.status', 'approved').where('e.is_active', true).whereBetween('i.expiry_date', [from, toDate]), 'e.id', ctx);
    const [count] = await queryBuilder().count<{ count: string }[]>('i.id as count');
    const rows = await queryBuilder().orderBy('i.expiry_date').orderBy('i.id').limit(limit)
      .select('i.id', 'r.title', db.raw(`${NAME('e')} as employee_name`), 'e.id as employee_id', 'e.photo_url', db.raw("to_char(i.expiry_date, 'YYYY-MM-DD') as expiry_date"));
    return { total: Number(count?.count ?? 0), rows };
  },

  /** Requests waiting for something, for employees in scope. `viewer` is the signed-in employee (own swaps to answer). */
  async pending(ctx: ScopeCtx, viewer: number | null) {
    const scoped = (table: string) => applyEmployeeScope(db(`${table} as r`), 'r.employee_id', ctx);
    const count = async (queryBuilder: ReturnType<typeof db>) => Number(((await queryBuilder.count<{ count: string }[]>('r.id as count'))[0])?.count ?? 0);
    const [documents, workTypes, shifts, swaps, swapsToAnswer] = await Promise.all([
      count(scoped('document_request_items').where('r.status', 'requested').whereNull('r.file_url')),
      count(scoped('work_type_requests').where('r.status', 'requested')),
      count(scoped('shift_requests').where('r.status', 'requested').whereNull('r.reallocate_to')),
      count(scoped('shift_requests').where('r.status', 'requested').whereNotNull('r.reallocate_to')),
      viewer ? count(db('shift_requests as r').where({ 'r.status': 'requested', 'r.partner_response': 'pending', 'r.reallocate_to': viewer })) : Promise.resolve(0),
    ]);
    return { documents, workTypes, shifts, swaps, swapsToAnswer };
  },
};
