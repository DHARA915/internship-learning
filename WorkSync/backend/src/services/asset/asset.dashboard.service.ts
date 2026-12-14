import { PERMISSION_KEYS } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { assetDashboardRepository as repo } from '../../repositories/asset/asset.dashboard.repository.js';
import type { AssetDashboard } from '../../types/asset/asset.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AssetDashboardQuery } from '../../validators/asset/asset.dashboard.validator.js';

const keys = PERMISSION_KEYS;

/** Assets → Dashboard: my own assets, or (managers, HR) what the team / everyone holds, the year's hand-overs and the stock. */
export const assetDashboardService = {
  /** Builds the dashboard for the viewer's own or team view (which numbers and stock show depends on the viewer's permissions). */
  async get(access: ResolvedAccess, query: AssetDashboardQuery, now = new Date()): Promise<AssetDashboard> {
    const ctx = accessService.require(access, keys.assetDashboard.view);
    // A viewer whose scope is only their own sees their own numbers whatever the tab says; someone with no employee record (the Super Admin) has no "own" and sees the company.
    const view = ctx.employeeId === null || (query.view === 'team' && ctx.scope !== 'own') ? 'team' : 'own';
    const today = dayOf(now);
    const year = Number(today.slice(0, 4));
    const mayDecideRequests = view === 'team' && accessService.can(access, keys.assetRequest.view);
    const mayDecideReturns = view === 'team' && accessService.can(access, keys.returnRequest.view);
    const [headcount, holding, held, byCategory, byMonth, requests, recentReturns, pendingReturns, stock] = await Promise.all([
      repo.headcount(view, ctx), repo.holdingCounts(view, ctx), repo.held(view, ctx), repo.byCategory(view, ctx), repo.handoversByMonth(view, ctx, `${year}-01-01`, `${year}-12-31`),
      repo.requestsByStatus(view, ctx), repo.recentReturns(view, ctx), view === 'own' || mayDecideReturns ? repo.pendingReturns(view, ctx) : Promise.resolve(null),
      view === 'team' && accessService.can(access, keys.asset.view) ? repo.stock() : Promise.resolve(null),
    ]);
    return {
      view, today, headcount: view === 'own' ? 1 : headcount, holding, requests, held, recent_returns: recentReturns, by_category: byCategory,
      waiting_requests: mayDecideRequests || view === 'own' ? requests.requested : null,
      pending_returns: pendingReturns,
      year: { year, handovers: byMonth.reduce((sum, entry) => sum + entry.count, 0), by_month: byMonth }, stock,
    };
  },
};
