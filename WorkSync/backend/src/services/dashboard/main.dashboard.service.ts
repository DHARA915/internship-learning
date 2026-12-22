import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { addDays } from '../../utils/leaveCalendar.js';
import { accessService } from '../access/access.service.js';
import { employeeDashboardService } from '../employee/employee.dashboard.service.js';
import { attendanceDashboardService } from '../attendance/attendance.dashboard.service.js';
import { leaveDashboardService } from '../leave/leave.dashboard.service.js';
import { assetDashboardService } from '../asset/asset.dashboard.service.js';
import { payrollDashboardService } from '../payroll/payroll.dashboard.service.js';
import { recruitmentDashboardService } from '../recruitment/recruitment.dashboard.service.js';
import { projectDashboardService } from '../project/project.dashboard.service.js';
import { mainDashboardRepository as repo } from '../../repositories/dashboard/main.dashboard.repository.js';
import type { ResolvedAccess, ScopeCtx } from '../../types/access/access.types.js';
import type { MainDashboard, MainDashboardView } from '../../types/dashboard/main.dashboard.types.js';

const BIRTHDAY_DAYS = 30;
const LIST_SIZE = 8;

/** Each day of the year from `today` on, with its date and how far away it is: "12-24" → 2026-12-24, 2 days. */
export function upcomingDays(today: string, days: number): Map<string, { date: string; days_left: number }> {
  const upcoming = new Map<string, { date: string; days_left: number }>();
  for (let offset = 0; offset <= days; offset += 1) {
    const date = addDays(today, offset);
    upcoming.set(date.slice(5), { date, days_left: offset });
    // Someone born on 29 February celebrates on the 28th in a year without one.
    if (date.endsWith('-02-28') && addDays(date, 1).endsWith('-03-01')) upcoming.set('02-29', { date, days_left: offset });
  }
  return upcoming;
}

async function upcomingBirthdays(ctx: ScopeCtx, today: string): Promise<NonNullable<MainDashboard['birthdays']>> {
  const days = upcomingDays(today, BIRTHDAY_DAYS);
  const people = await repo.birthdaysOn([...days.keys()], ctx);
  const rows = people.map(({ month_day: monthDay, ...person }) => ({ ...person, ...days.get(monthDay)! }))
    .sort((first, second) => first.days_left - second.days_left || first.name.localeCompare(second.name));
  return { total: rows.length, rows: rows.slice(0, LIST_SIZE) };
}

/**
 * The top-level "Dashboard" every role lands on. It asks each module for its own Dashboard and passes it on as it is, so a number here and on
 * that module's page never disagree and each module keeps deciding what this viewer may see; a module the viewer may not open is null.
 */
export const mainDashboardService = {
  async get(access: ResolvedAccess, now = new Date()): Promise<MainDashboard> {
    const ctx = accessService.require(access, keys.dashboard.view);
    const can = (key: string) => accessService.can(access, key);
    const view: MainDashboardView = ctx.scope === 'all' ? 'company' : ctx.scope === 'own' ? 'personal' : 'team';
    const company = view === 'company';
    const today = dayOf(now);
    const query = { view: view === 'personal' ? 'own' as const : 'team' as const };
    const mayBirthdays = view !== 'personal' && access.fields.personal !== 'hidden';

    const [employee, attendance, leave, assets, payroll, recruitment, project, birthdays, assetCategories] = await Promise.all([
      employeeDashboardService.get(access),
      can(keys.attendanceDashboard.view) ? attendanceDashboardService.get(access, query) : null,
      can(keys.leaveDashboard.view) ? leaveDashboardService.get(access, query) : null,
      can(keys.assetDashboard.view) ? assetDashboardService.get(access, query) : null,
      can(keys.payrollDashboard.view) ? payrollDashboardService.get(access, { view: company ? 'company' : 'own' }) : null,
      company && can(keys.recruitmentDashboard.view) ? recruitmentDashboardService.get(access) : null,
      can(keys.projectDashboard.view) ? projectDashboardService.get(access, query) : null,
      mayBirthdays ? upcomingBirthdays(ctx, today) : null,
      company && can(keys.asset.view) ? repo.assetCategories() : null,
    ]);
    return { view, today, employee, attendance, leave, assets, payroll, recruitment, project, birthdays, asset_categories: assetCategories };
  },
};
