import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyOwnOrTeam } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { DashboardLeave } from '../../types/leave/leave.types.js';

type View = 'own' | 'team';
const NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
/** Requests of the people in the view (mine, or my team's without me); only active employees. */
const requests = (view: View, ctx: ScopeCtx) => applyOwnOrTeam(
  db('leave_requests as r').join('employees as e', 'e.id', 'r.employee_id').join('leave_types as t', 't.id', 'r.leave_type_id').where('e.is_active', true), view, ctx);
const approved = (view: View, ctx: ScopeCtx) => requests(view, ctx).where('r.status', 'approved');
type RawLeave = Omit<DashboardLeave, 'days'> & { days: string };
const LEAVE_COLUMNS = (): (string | Knex.Raw)[] => [db.raw(`${NAME} as employee_name`), 'e.badge_id', 't.name as leave_type', DATE('r.start_date', 'start_date'), DATE('r.end_date', 'end_date'), 'r.days'];
const shape = (row: RawLeave): DashboardLeave => ({ ...row, days: Number(row.days) });

/** Leave → Dashboard: the numbers behind the cards and charts. Every query is narrowed to the view's employees (`ctx` = the permission's scope). */
export const leaveDashboardRepository = {
  async headcount(view: View, ctx: ScopeCtx): Promise<number> {
    const [row] = await applyOwnOrTeam(db('employees as e').where('e.is_active', true), view, ctx).count<{ count: string }[]>('e.id as count');
    return Number(row?.count ?? 0);
  },

  /** Approved leave that covers `today`. */
  async onLeave(view: View, ctx: ScopeCtx, today: string): Promise<DashboardLeave[]> {
    const rows = await approved(view, ctx).where('r.start_date', '<=', today).andWhere('r.end_date', '>=', today).select(LEAVE_COLUMNS()).orderByRaw(NAME);
    return (rows as RawLeave[]).map(shape);
  },

  /** Approved leave that starts after `today` and up to `until`, soonest first. */
  async starting(view: View, ctx: ScopeCtx, today: string, until: string): Promise<DashboardLeave[]> {
    const rows = await approved(view, ctx).where('r.start_date', '>', today).andWhere('r.start_date', '<=', until).select(LEAVE_COLUMNS()).orderBy('r.start_date').orderByRaw(NAME).limit(200);
    return (rows as RawLeave[]).map(shape);
  },

  /** Requests waiting for a decision (the status `requested`). */
  async waiting(view: View, ctx: ScopeCtx): Promise<number> {
    const [row] = await requests(view, ctx).where('r.status', 'requested').count<{ count: string }[]>('r.id as count');
    return Number(row?.count ?? 0);
  },

  /** Approved days of leave that start within the year, per leave type. */
  async daysByType(view: View, ctx: ScopeCtx, from: string, to: string): Promise<{ name: string; days: number }[]> {
    const rows = await approved(view, ctx).whereBetween('r.start_date', [from, to]).groupBy('t.name').select('t.name', db.raw('sum(r.days) as days')).orderBy('days', 'desc');
    return rows.map((row) => ({ name: row.name as string, days: Number(row.days) }));
  },

  /** Approved days of leave that start within the year, per month (the month the leave starts in). */
  async daysByMonth(view: View, ctx: ScopeCtx, from: string, to: string): Promise<{ month: number; days: number }[]> {
    const rows = await approved(view, ctx).whereBetween('r.start_date', [from, to]).groupByRaw('extract(month from r.start_date)').select(db.raw('extract(month from r.start_date)::int as month'), db.raw('sum(r.days) as days'));
    return rows.map((row) => ({ month: row.month as number, days: Number(row.days) }));
  },

  /** One employee's balance per leave type. */
  async balancesOf(employeeId: number): Promise<{ leave_type: string; total_days: number; used_days: number }[]> {
    const rows = await db('leave_balances as b').join('leave_types as t', 't.id', 'b.leave_type_id').where('b.employee_id', employeeId).andWhere('t.is_active', true)
      .select('t.name as leave_type', db.raw('(b.assigned_days + b.carryforward_days) as total_days'), 'b.used_days').orderByRaw('lower(t.name)');
    return rows.map((row) => ({ leave_type: row.leave_type as string, total_days: Number(row.total_days), used_days: Number(row.used_days) }));
  },
};
