import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { moduleCards } from './main.dashboard.modules.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** Which Main Dashboard a person gets: the scope of the (Employee) dashboard permission decides, exactly as the Employee Dashboard itself does. */
export type MainDashboardView = 'company' | 'team' | 'personal';

/**
 * The top-level "Dashboard" every role lands on: one headline card per module the viewer may open (Attendance, Leave,
 * Assets, Payroll, Recruitment, Project), reusing each module's own Dashboard service so the numbers here and on that
 * module's own Dashboard page never disagree. It never re-derives a query itself — see `main.dashboard.modules.ts`.
 */
export const mainDashboardService = {
  async get(access: ResolvedAccess) {
    const ctx = accessService.require(access, PERMISSION_KEYS.dashboard.view);
    const view: MainDashboardView = ctx.scope === 'all' ? 'company' : ctx.scope === 'own' ? 'personal' : 'team';
    const modules = await moduleCards(access, view);
    return { view, modules };
  },
};
