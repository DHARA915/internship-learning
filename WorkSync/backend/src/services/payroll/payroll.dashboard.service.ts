import { PERMISSION_KEYS } from '../../permissions/index.js';
import { addDays } from '../../utils/leaveCalendar.js';
import { dayOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { payrollDashboardRepository as repo } from '../../repositories/payroll/payroll.dashboard.repository.js';
import { payslipRepository } from '../../repositories/payroll/payroll.payslip.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { CompanyPayroll, OwnPayroll, PayrollDashboard } from '../../types/payroll/payroll.dashboard.types.js';
import type { PayrollDashboardQuery } from '../../validators/payroll/payroll.dashboard.validator.js';

const keys = PERMISSION_KEYS;
/** How many days ahead "contracts ending soon" looks. */
const ENDING_SOON_DAYS = 60;

/** The last finished month before `today` ("2026-12-19" → "2026-11"). */
const lastFinishedMonth = (today: string) => {
  const date = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** Payroll → Dashboard: my own pay (employees, managers: everyone sees only their own), or the company's payroll for HR and the Super Admin. */
export const payrollDashboardService = {
  async get(access: ResolvedAccess, query: PayrollDashboardQuery, now = new Date()): Promise<PayrollDashboard> {
    const ctx = accessService.require(access, keys.payrollDashboard.view);
    // Only scope "all" may see the company; a viewer whose scope is their own gets their own pay whatever the tab says. No employee record (the Super Admin) = the company only.
    const view = ctx.employeeId === null || (query.view === 'company' && ctx.scope !== 'own') ? 'company' : 'own';
    const today = dayOf(now);
    if (view === 'own') return { view, today, own: await this.own(ctx.employeeId as number, Number(today.slice(0, 4))), company: null };
    const finished = lastFinishedMonth(today);
    // Only a finished month can be paid: a later month asked for is brought back to the last finished one.
    const month = query.month && query.month <= finished ? query.month : finished;
    return { view, today, own: null, company: await this.company(access, ctx, month, today) };
  },

  async own(employeeId: number, year: number): Promise<OwnPayroll> {
    const [latest, recent, yearTotals, contract] = await Promise.all([repo.ownLatest(employeeId), repo.ownRecent(employeeId), repo.ownYear(employeeId, year), repo.ownContract(employeeId)]);
    return { latest, recent, year: yearTotals, contract };
  },

  async company(access: ResolvedAccess, ctx: ReturnType<typeof accessService.require>, month: string, today: string): Promise<CompanyPayroll> {
    const year = Number(month.slice(0, 4));
    const mayViewContracts = accessService.can(access, keys.contract.view);
    const [monthly, byMonth, byDepartment, eligible, counts, ending] = await Promise.all([
      repo.monthTotals(month, ctx), repo.companyByMonth(year, ctx), repo.byDepartment(month, ctx), payslipRepository.eligible(month, ctx),
      mayViewContracts ? repo.contractCounts(ctx) : Promise.resolve(null), mayViewContracts ? repo.endingSoon(ctx, today, addDays(today, ENDING_SOON_DAYS)) : Promise.resolve(null),
    ]);
    // Who still has no payslip for the month: people the viewer may make one for (the HR ladder), without one yet.
    const allowed = await accessService.actableIds(access, eligible.map((person) => person.id));
    const made = await repo.withPayslip(month, eligible.map((person) => person.id));
    const missing = eligible.filter((person) => allowed.has(person.id) && !made.has(person.id));
    return {
      month, totals: monthly.totals, by_status: monthly.by_status, year: { year, by_month: byMonth }, by_department: byDepartment,
      to_generate: { count: missing.length, people: missing.slice(0, 6) },
      contracts: counts && ending ? { ...counts, ending_soon: ending } : null,
    };
  },
};
