import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import { EMPLOYEE_NAME } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { CompanyPayroll, DashboardMonth, DashboardPayslip, OwnPayroll } from '../../types/payroll/payroll.dashboard.types.js';

const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
const SLIP_COLUMNS = ['p.id', DATE('p.period_start', 'period_start'), 'p.gross', db.raw('(p.deductions + p.loss_of_pay_amount) as deductions'), 'p.net', 'p.status'] as const;
const toSlip = (row: Record<string, unknown>): DashboardPayslip => ({ id: row.id as number, period_start: row.period_start as string, gross: Number(row.gross), deductions: Number(row.deductions), net: Number(row.net), status: row.status as DashboardPayslip['status'] });
const toMonths = (rows: { month: number; gross: string | number; net: string | number }[]): DashboardMonth[] => rows.map((row) => ({ month: Number(row.month), gross: Number(row.gross), net: Number(row.net) }));

/** What an employee sees of their own pay: confirmed and paid payslips only. */
const mine = (employeeId: number) => db('payslips as p').where('p.employee_id', employeeId).whereIn('p.status', ['confirmed', 'paid']);

/** Payroll → Dashboard: every query is narrowed to my own payslips, or to the employees the permission's scope reaches. */
export const payrollDashboardRepository = {
  async ownLatest(employeeId: number): Promise<DashboardPayslip | null> {
    const row = await mine(employeeId).orderBy('p.period_start', 'desc').first(...SLIP_COLUMNS);
    return row ? toSlip(row) : null;
  },

  async ownRecent(employeeId: number): Promise<DashboardPayslip[]> {
    return (await mine(employeeId).orderBy('p.period_start', 'desc').limit(6).select(...SLIP_COLUMNS)).map(toSlip);
  },

  async ownYear(employeeId: number, year: number): Promise<OwnPayroll['year']> {
    const range: [string, string] = [`${year}-01-01`, `${year}-12-31`];
    const [totals] = await mine(employeeId).whereBetween('p.period_start', range)
      .select(db.raw('count(p.id)::int as payslips'), db.raw('coalesce(sum(p.gross), 0) as gross'), db.raw('coalesce(sum(p.deductions + p.loss_of_pay_amount), 0) as deductions'), db.raw('coalesce(sum(p.net), 0) as net'));
    const months = await mine(employeeId).whereBetween('p.period_start', range).groupByRaw('extract(month from p.period_start)')
      .select(db.raw('extract(month from p.period_start)::int as month'), db.raw('sum(p.gross) as gross'), db.raw('sum(p.net) as net'));
    return { year, payslips: Number(totals?.payslips ?? 0), gross: Number(totals?.gross ?? 0), deductions: Number(totals?.deductions ?? 0), net: Number(totals?.net ?? 0), by_month: toMonths(months) };
  },

  /** The active contract, otherwise the latest one that counts for pay. */
  async ownContract(employeeId: number): Promise<OwnPayroll['contract']> {
    const row = await db('employee_contracts').where({ employee_id: employeeId }).whereIn('contract_status', ['active', 'expired', 'terminated'])
      .orderByRaw("(contract_status = 'active') desc, contract_start_date desc")
      .first('id', 'contract_name', 'contract_status', 'wage_type', 'annual_basic', 'hourly_wage', DATE('contract_start_date', 'start_date'), DATE('contract_end_date', 'end_date'));
    return row ? { id: row.id, name: row.contract_name, status: row.contract_status, wage_type: row.wage_type, start_date: row.start_date, end_date: row.end_date, annual_basic: row.annual_basic === null ? null : Number(row.annual_basic), hourly_wage: row.hourly_wage === null ? null : Number(row.hourly_wage) } : null;
  },

  async monthTotals(month: string, ctx: ScopeCtx): Promise<{ totals: CompanyPayroll['totals']; by_status: CompanyPayroll['by_status'] }> {
    const rows = await applyEmployeeScope(db('payslips as p').where('p.period_start', `${month}-01`), 'p.employee_id', ctx)
      .groupBy('p.status').select('p.status', db.raw('count(p.id)::int as count'), db.raw('sum(p.gross) as gross'), db.raw('sum(p.deductions + p.loss_of_pay_amount) as deductions'), db.raw('sum(p.net) as net'));
    const sum = (field: 'gross' | 'deductions' | 'net') => rows.reduce((total, row) => total + Number(row[field] ?? 0), 0);
    const count = (status: string) => Number(rows.find((row) => row.status === status)?.count ?? 0);
    const by_status = { draft: count('draft'), confirmed: count('confirmed'), paid: count('paid') };
    return { totals: { payslips: by_status.draft + by_status.confirmed + by_status.paid, gross: sum('gross'), deductions: sum('deductions'), net: sum('net') }, by_status };
  },

  async companyByMonth(year: number, ctx: ScopeCtx): Promise<DashboardMonth[]> {
    const rows = await applyEmployeeScope(db('payslips as p').whereBetween('p.period_start', [`${year}-01-01`, `${year}-12-31`]), 'p.employee_id', ctx)
      .groupByRaw('extract(month from p.period_start)').select(db.raw('extract(month from p.period_start)::int as month'), db.raw('sum(p.gross) as gross'), db.raw('sum(p.net) as net'));
    return toMonths(rows);
  },

  async byDepartment(month: string, ctx: ScopeCtx): Promise<CompanyPayroll['by_department']> {
    const rows = await applyEmployeeScope(db('payslips as p').where('p.period_start', `${month}-01`), 'p.employee_id', ctx)
      .groupByRaw("coalesce(p.department, 'No department')").select(db.raw("coalesce(p.department, 'No department') as name"), db.raw('count(p.id)::int as count'), db.raw('sum(p.net) as net')).orderBy('net', 'desc');
    return rows.map((row) => ({ name: row.name as string, count: Number(row.count), net: Number(row.net) }));
  },

  /** Employees who have a payslip for the month (any status), to tell who is still missing one. */
  async withPayslip(month: string, employeeIds: number[]): Promise<Set<number>> {
    if (!employeeIds.length) return new Set();
    return new Set((await db('payslips').where('period_start', `${month}-01`).whereIn('employee_id', employeeIds).select('employee_id')).map((row) => row.employee_id as number));
  },

  async contractCounts(ctx: ScopeCtx): Promise<{ active: number; draft: number }> {
    const rows = await applyEmployeeScope(db('employee_contracts as c').join('employees as e', 'e.id', 'c.employee_id').where('e.is_active', true), 'c.employee_id', ctx)
      .whereIn('c.contract_status', ['active', 'draft']).groupBy('c.contract_status').select('c.contract_status as status', db.raw('count(c.id)::int as count'));
    const count = (status: string) => Number(rows.find((row) => row.status === status)?.count ?? 0);
    return { active: count('active'), draft: count('draft') };
  },

  /** Active contracts that end between two dates (the soonest first). */
  async endingSoon(ctx: ScopeCtx, from: string, to: string): Promise<NonNullable<CompanyPayroll['contracts']>['ending_soon']> {
    return applyEmployeeScope(db('employee_contracts as c').join('employees as e', 'e.id', 'c.employee_id').where('e.is_active', true).where('c.contract_status', 'active')
      .whereBetween('c.contract_end_date', [from, to]), 'c.employee_id', ctx)
      .orderBy('c.contract_end_date').limit(6).select('c.id', 'c.contract_name as name', db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id', DATE('c.contract_end_date', 'end_date'));
  },
};
