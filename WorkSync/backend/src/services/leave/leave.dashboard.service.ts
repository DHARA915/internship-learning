import { PERMISSION_KEYS } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { addDays } from '../../utils/leaveCalendar.js';
import { accessService } from '../access/access.service.js';
import { holidayRepository } from '../../repositories/leave/leave.holiday.repository.js';
import { leaveDashboardRepository as repo } from '../../repositories/leave/leave.dashboard.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { HolidayRow, LeaveDashboard } from '../../types/leave/leave.types.js';
import type { LeaveDashboardQuery } from '../../validators/leave/leave.dashboard.validator.js';

const keys = PERMISSION_KEYS;
const UPCOMING_DAYS = 30;
const LIST_SIZE = 8;
const HOLIDAYS_SHOWN = 4;

/** The next company-wide holidays on or after `today`; a recurring holiday comes back every year, so its next occurrence (this year or the next) is used. */
export function nextHolidays(rows: HolidayRow[], today: string): { name: string; start_date: string; end_date: string }[] {
  const year = Number(today.slice(0, 4));
  const occurrences = rows.filter((row) => row.is_for_all).flatMap((row) => {
    const years = row.is_recurring ? [year, year + 1] : [Number(row.start_date.slice(0, 4))];
    const upcoming = years.map((occurrenceYear) => {
      const start = row.is_recurring ? `${occurrenceYear}${row.start_date.slice(4)}` : row.start_date;
      return { name: row.name, start_date: start, end_date: addDays(start, row.days - 1) };
    }).filter((holiday) => holiday.end_date >= today);
    return upcoming.slice(0, 1);
  });
  return occurrences.sort((first, second) => first.start_date.localeCompare(second.start_date)).slice(0, HOLIDAYS_SHOWN);
}

/** Leave → Dashboard: my own leave, or (managers, HR) the team's / everyone's leave today, coming up and this year. */
export const leaveDashboardService = {
  /** Builds the dashboard: own or team numbers (on leave today, starting soon, waiting decisions, the year by type/month) plus upcoming company holidays. */
  async get(access: ResolvedAccess, query: LeaveDashboardQuery, now = new Date()): Promise<LeaveDashboard> {
    const ctx = accessService.require(access, keys.leaveDashboard.view);
    // A viewer whose scope is only their own sees their own numbers whatever the tab says.
    const view = query.view === 'team' && ctx.scope !== 'own' ? 'team' : 'own';
    const today = dayOf(now);
    const year = Number(today.slice(0, 4));
    // Waiting requests of a team are the ones this person may decide; without that permission the card shows 0.
    const waitingCtx = view === 'own' ? ctx : accessService.can(access, keys.leaveRequest.view) ? accessService.require(access, keys.leaveRequest.view) : null;
    const [headcount, onLeave, starting, waiting, byType, byMonth, balances, holidays] = await Promise.all([
      repo.headcount(view, ctx), repo.onLeave(view, ctx, today), repo.starting(view, ctx, today, addDays(today, UPCOMING_DAYS)),
      waitingCtx ? repo.waiting(view, waitingCtx) : 0, repo.daysByType(view, ctx, `${year}-01-01`, `${year}-12-31`), repo.daysByMonth(view, ctx, `${year}-01-01`, `${year}-12-31`),
      view === 'own' && access.employeeId !== null ? repo.balancesOf(access.employeeId) : [], holidayRepository.list({}),
    ]);
    const weekEnd = addDays(today, 6);
    return {
      view, today, headcount: view === 'own' ? 1 : headcount,
      on_leave_today: { count: new Set(onLeave.map((leave) => leave.badge_id ?? leave.employee_name)).size, people: onLeave.slice(0, LIST_SIZE) },
      upcoming: starting.slice(0, LIST_SIZE), starting_this_week: starting.filter((leave) => leave.start_date <= weekEnd).length,
      waiting_requests: waiting,
      year: { year, days_taken: byType.reduce((sum, entry) => sum + entry.days, 0), by_type: byType, by_month: byMonth },
      balances: balances.map((balance) => ({ ...balance, available_days: balance.total_days - balance.used_days })),
      holidays: nextHolidays(holidays, today),
    };
  },
};
