import { db } from '../../config/database.js';
import { EMPLOYEE_NAME } from '../../utils/sqlText.js';
import { applyOwnOrTeam } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { AssetDashboard, DashboardHeld, DashboardReturned } from '../../types/asset/asset.types.js';

type View = 'own' | 'team';
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);

/** Units the people in the view hold right now (mine, or my team's without me); only active employees. */
const holding = (view: View, ctx: ScopeCtx) => applyOwnOrTeam(
  db('asset_allocations as al').join('employees as e', 'e.id', 'al.employee_id').join('asset_items as i', 'i.id', 'al.asset_item_id').join('assets as a', 'a.id', 'i.asset_id')
    .join('asset_categories as c', 'c.id', 'a.category_id').where('e.is_active', true).whereNull('al.returned_at'), view, ctx);

/** Assets → Dashboard: the numbers behind the cards and charts. Every query is narrowed to the view's employees (`ctx` = the permission's scope). */
export const assetDashboardRepository = {
  async headcount(view: View, ctx: ScopeCtx): Promise<number> {
    const [row] = await applyOwnOrTeam(db('employees as e').where('e.is_active', true), view, ctx).count<{ count: string }[]>('e.id as count');
    return Number(row?.count ?? 0);
  },

  async holdingCounts(view: View, ctx: ScopeCtx): Promise<{ units: number; people: number }> {
    const row = await holding(view, ctx).first(db.raw('count(al.id)::int as units'), db.raw('count(distinct al.employee_id)::int as people'));
    return { units: Number(row?.units ?? 0), people: Number(row?.people ?? 0) };
  },

  async held(view: View, ctx: ScopeCtx): Promise<DashboardHeld[]> {
    return holding(view, ctx).select(db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id', 'a.name as asset_name', 'i.serial_no', DATE('al.assigned_at', 'assigned_at')).orderBy('al.assigned_at', 'desc').orderBy('al.id', 'desc').limit(8) as unknown as Promise<DashboardHeld[]>;
  },

  async byCategory(view: View, ctx: ScopeCtx): Promise<{ name: string; count: number }[]> {
    const rows = await holding(view, ctx).groupBy('c.name').select('c.name', db.raw('count(al.id)::int as count')).orderBy('count', 'desc');
    return rows.map((row) => ({ name: row.name as string, count: Number(row.count) }));
  },

  /** Hand-overs per month of the year (the month the unit was given). */
  async handoversByMonth(view: View, ctx: ScopeCtx, from: string, to: string): Promise<{ month: number; count: number }[]> {
    const rows = await applyOwnOrTeam(db('asset_allocations as al').join('employees as e', 'e.id', 'al.employee_id').where('e.is_active', true), view, ctx)
      .whereBetween('al.assigned_at', [from, to]).groupByRaw('extract(month from al.assigned_at)').select(db.raw('extract(month from al.assigned_at)::int as month'), db.raw('count(al.id)::int as count'));
    return rows.map((row) => ({ month: Number(row.month), count: Number(row.count) }));
  },

  async requestsByStatus(view: View, ctx: ScopeCtx): Promise<AssetDashboard['requests']> {
    const rows = await applyOwnOrTeam(db('asset_requests as r').join('employees as e', 'e.id', 'r.employee_id').where('e.is_active', true), view, ctx)
      .groupBy('r.status').select('r.status', db.raw('count(r.id)::int as count'));
    const count = (status: string) => Number(rows.find((row) => row.status === status)?.count ?? 0);
    return { requested: count('requested'), approved: count('approved'), rejected: count('rejected') };
  },

  async pendingReturns(view: View, ctx: ScopeCtx): Promise<number> {
    const row = await applyOwnOrTeam(db('asset_returns as rt').join('asset_allocations as al', 'al.id', 'rt.allocation_id').join('employees as e', 'e.id', 'al.employee_id').where('e.is_active', true), view, ctx)
      .where('rt.status', 'requested').first(db.raw('count(rt.id)::int as count'));
    return Number(row?.count ?? 0);
  },

  async recentReturns(view: View, ctx: ScopeCtx): Promise<DashboardReturned[]> {
    return applyOwnOrTeam(db('asset_returns as rt').join('asset_allocations as al', 'al.id', 'rt.allocation_id').join('employees as e', 'e.id', 'al.employee_id')
      .join('asset_items as i', 'i.id', 'al.asset_item_id').join('assets as a', 'a.id', 'i.asset_id').where('rt.status', 'approved'), view, ctx)
      .select(db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id', 'a.name as asset_name', 'i.serial_no', DATE('rt.return_date', 'return_date'), 'rt.return_condition').orderBy('rt.return_date', 'desc').orderBy('rt.id', 'desc').limit(8) as unknown as Promise<DashboardReturned[]>;
  },

  /** The whole stock by unit status (company-wide: only shown to someone who may view assets). */
  async stock(): Promise<NonNullable<AssetDashboard['stock']>> {
    const rows = await db('asset_items').groupBy('status').select('status', db.raw('count(id)::int as count'));
    const count = (status: string) => Number(rows.find((row) => row.status === status)?.count ?? 0);
    const available = count('available');
    const allocated = count('allocated');
    const damaged = count('damaged');
    const lost = count('lost');
    return { total: available + allocated + damaged + lost, available, allocated, damaged, lost };
  },
};
