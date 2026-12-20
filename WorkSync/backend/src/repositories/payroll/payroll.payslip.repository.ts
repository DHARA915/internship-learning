import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope, applyOwnOrTeam } from '../access/access.scope.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { PayslipLineRow, PayslipListItem, PayslipStatus } from '../../types/payroll/payroll.payslip.types.js';
import type { PayslipListQuery } from '../../validators/payroll/payroll.payslip.validator.js';
import type { PayslipCalculation } from '../../services/payroll/payroll.payslip.calculator.js';

type Calculated = Extract<PayslipCalculation, { ok: true }>;

const EMPLOYEE_NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
const MONEY = ['basic', 'allowances', 'overtime_amount', 'gross', 'loss_of_pay_amount', 'deductions', 'net'] as const;
const DAYS = ['not_employed_days', 'unpaid_leave_days', 'absent_days', 'loss_of_pay_days', 'paid_days'] as const;
const toNumbers = <T extends Record<string, unknown>>(row: T): T => {
  const out: Record<string, unknown> = { ...row };
  for (const key of [...MONEY, ...DAYS]) if (key in out && out[key] !== null) out[key] = Number(out[key]);
  return out as T;
};
const SORT: Record<PayslipListQuery['sort'], string> = { employee: 'employee_name', period_start: 'p.period_start', gross: 'p.gross', net: 'p.net', status: 'p.status' };
const LIST_COLUMNS = [
  'p.id', 'p.employee_id', 'p.employee_name', 'p.badge_id', 'e.photo_url as employee_photo_url', 'p.department', 'p.job_position', 'p.status',
  DATE('p.period_start', 'period_start'), DATE('p.period_end', 'period_end'), DATE('p.paid_on', 'paid_on'),
  'p.basic', 'p.gross', 'p.deductions', 'p.loss_of_pay_amount', 'p.net', 'p.wage_type', 'p.loss_of_pay_days', 'p.lost_minutes',
];

const baseQuery = () => db('payslips as p').join('employees as e', 'e.id', 'p.employee_id').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id');

/**
 * Scope, then the filters. Your own payslips (scope own, or the My Payslips view) never include a draft: it is not yours to read until it is confirmed.
 * The People view (`team`) is everyone else's, never your own; without a view the permission's scope decides alone.
 */
function applyFilters(query: Knex.QueryBuilder, filters: Partial<PayslipListQuery>, ctx: ScopeCtx) {
  if (filters.view) applyOwnOrTeam(query, filters.view, ctx); else applyEmployeeScope(query, 'p.employee_id', ctx);
  if (ctx.scope === 'own' || filters.view === 'own') query.whereIn('p.status', ['confirmed', 'paid']);
  if (filters.search) {
    const like = `%${escapeLike(filters.search)}%`;
    query.where((condition) => condition.whereILike('p.employee_name', like).orWhereILike('p.badge_id', like));
  }
  if (filters.month) query.where('p.period_start', `${filters.month}-01`);
  if (filters.status?.length) query.whereIn('p.status', filters.status);
  if (filters.employee_id) query.where('p.employee_id', filters.employee_id);
  if (filters.ids?.length) query.whereIn('p.id', filters.ids);
  if (filters.department_id) query.where('w.department_id', filters.department_id);
  return query;
}

export interface SnapshotMeta { employee_name: string; badge_id: string | null; department: string | null; job_position: string | null; structure_name: string | null }

export const payslipRepository = {
  async list(filters: PayslipListQuery, ctx: ScopeCtx): Promise<{ rows: PayslipListItem[]; total: number }> {
    const direction = filters.order === 'asc' ? 'asc' : 'desc';
    const [[count], rows] = await Promise.all([
      applyFilters(baseQuery(), filters, ctx).count<{ count: string }[]>('p.id as count'),
      applyFilters(baseQuery(), filters, ctx).select(LIST_COLUMNS).orderByRaw(`${SORT[filters.sort]} ${direction} nulls last, p.id ${direction}`)
        .limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows.map(toNumbers) as PayslipListItem[], total: Number(count?.count ?? 0) };
  },

  async findById(id: number): Promise<(PayslipListItem & Record<string, unknown>) | undefined> {
    const row = await baseQuery().where('p.id', id).first(...LIST_COLUMNS, 'p.contract_id', 'p.contract_name', 'p.structure_name', 'p.calendar_days', 'p.working_days',
      'p.not_employed_days', 'p.unpaid_leave_days', 'p.absent_days', 'p.paid_days', 'p.overtime_minutes', 'p.worked_minutes', 'p.paid_leave_minutes', 'p.expected_minutes', 'p.short_minutes', 'p.allowances', 'p.overtime_amount',
      db.raw("to_char(p.generated_at, 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as generated_at"), db.raw("to_char(p.confirmed_at, 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as confirmed_at"));
    return row && toNumbers(row);
  },

  async linesOf(payslipId: number): Promise<PayslipLineRow[]> {
    const rows = await db('payslip_lines').where({ payslip_id: payslipId }).orderBy('sort_order').select('id', 'sort_order', 'kind', 'source', 'name', 'rule_text', 'amount');
    return rows.map((row) => ({ ...row, amount: Number(row.amount) }));
  },

  /**
   * Who can be given a payslip for a month: active employees who had joined by its last day and have an active, expired or terminated contract that touches it
   * (a Draft contract does not pay). The viewer's scope is applied; the HR ladder is applied by the service.
   */
  async eligible(month: string, ctx: ScopeCtx): Promise<{ id: number; name: string; badge_id: string | null }[]> {
    const first = `${month}-01`;
    const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const query = db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true)
      .andWhere((joined) => joined.whereNull('w.date_joining').orWhere('w.date_joining', '<=', last))
      .whereExists(db('employee_contracts as c').whereRaw('c.employee_id = e.id').whereIn('c.contract_status', ['active', 'expired', 'terminated'])
        .andWhere('c.contract_start_date', '<=', last).andWhere((open) => open.whereNull('c.contract_end_date').orWhere('c.contract_end_date', '>=', first)).select(db.raw('1')));
    applyEmployeeScope(query, 'e.id', ctx);
    return query.select('e.id', db.raw(`${EMPLOYEE_NAME} as name`), 'e.badge_id').orderBy('name');
  },

  /** Employees who already have a Draft payslip for the month (their contract may have changed since): the Generate page lists them with the rest, so its numbers match the Payslips list. */
  async draftHolders(month: string, ctx: ScopeCtx): Promise<{ id: number; name: string; badge_id: string | null }[]> {
    const query = db('payslips as p').join('employees as e', 'e.id', 'p.employee_id').where('p.period_start', `${month}-01`).where('p.status', 'draft');
    applyEmployeeScope(query, 'e.id', ctx);
    return query.select('e.id', db.raw(`${EMPLOYEE_NAME} as name`), 'e.badge_id').orderBy('name');
  },

  /** The employee behind each payslip id (empty when none exist). */
  async employeeIds(ids: number[]): Promise<number[]> {
    return (await db('payslips').whereIn('id', ids).select('employee_id')).map((row) => row.employee_id as number);
  },

  async statusesOf(ids: number[]): Promise<{ id: number; employee_id: number; status: PayslipStatus; employee_name: string }[]> {
    return db('payslips').whereIn('id', ids).select('id', 'employee_id', 'status', 'employee_name');
  },

  /** Names and badge ids, for messages about people who may not have a payslip yet. */
  async employeeNames(ids: number[]): Promise<{ id: number; name: string; badge_id: string | null }[]> {
    return db('employees as e').whereIn('e.id', ids).select('e.id', db.raw(`${EMPLOYEE_NAME} as name`), 'e.badge_id');
  },

  /** The payslips that already exist for these employees in a month (period start = the 1st). */
  async existing(month: string, employeeIds: number[]): Promise<{ id: number; employee_id: number; status: PayslipStatus; gross: number; net: number }[]> {
    const rows = await db('payslips').where('period_start', `${month}-01`).whereIn('employee_id', employeeIds).select('id', 'employee_id', 'status', 'gross', 'net');
    return rows.map((row) => ({ ...row, gross: Number(row.gross), net: Number(row.net) }));
  },

  /** Names to copy into a payslip: the person and, from the contract that pays them, the department, position and structure. */
  async snapshotMeta(employeeId: number, contractId: number, structureId: number | null): Promise<SnapshotMeta> {
    const row = await db('employees as e').join('employee_contracts as c', 'c.id', db.raw('?', [contractId]))
      .leftJoin('departments as d', 'd.id', 'c.department_id').leftJoin('job_positions as jp', 'jp.id', 'c.job_position_id')
      .where('e.id', employeeId).first(db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id', 'd.name as department', 'jp.name as job_position');
    const structure = structureId ? await db('salary_structures').where({ id: structureId }).first('name') : null;
    return { employee_name: row?.employee_name ?? '', badge_id: row?.badge_id ?? null, department: row?.department ?? null, job_position: row?.job_position ?? null, structure_name: structure?.name ?? null };
  },

  /** Writes a calculated payslip: a new draft, or (existingId) a draft made again from today's data, with its lines, in one transaction. */
  async save(calculation: Calculated, meta: SnapshotMeta, period: { start: string; end: string }, userId: number, existingId?: number): Promise<number> {
    const { amounts, days } = calculation;
    const values = {
      employee_id: calculation.employee_id, contract_id: calculation.contract_id, period_start: period.start, period_end: period.end, status: 'draft', paid_on: null,
      ...meta, contract_name: calculation.contract_name,
      calendar_days: days.calendar, working_days: days.working, not_employed_days: days.not_employed, unpaid_leave_days: days.unpaid_leave, absent_days: days.absent,
      loss_of_pay_days: days.loss_of_pay, paid_days: days.paid, overtime_minutes: days.overtime_minutes,
      wage_type: calculation.wage_type, worked_minutes: days.worked_minutes, paid_leave_minutes: days.paid_leave_minutes, expected_minutes: days.expected_minutes, lost_minutes: days.lost_minutes, short_minutes: days.short_minutes,
      basic: amounts.basic, allowances: amounts.allowances, overtime_amount: amounts.overtime, gross: amounts.gross, loss_of_pay_amount: amounts.loss_of_pay, deductions: amounts.deductions, net: amounts.net,
      created_by: userId, confirmed_by: null, confirmed_at: null, paid_by: null, generated_at: db.fn.now(), updated_at: db.fn.now(),
    };
    return db.transaction(async (trx) => {
      let id = existingId;
      if (id) {
        const updated = await trx('payslips').where({ id, status: 'draft' }).update(values);
        if (!updated) throw new Error('The payslip is no longer a draft');
        await trx('payslip_lines').where({ payslip_id: id }).del();
      } else {
        [{ id }] = await trx('payslips').insert(values).returning('id');
      }
      await trx('payslip_lines').insert(amounts.lines.map((line, index) => ({ payslip_id: id, sort_order: index, kind: line.kind, source: line.source, name: line.name, rule_text: line.rule_text, amount: line.amount })));
      return id as number;
    });
  },

  /** Moves payslips from one of `from` to `to` in one statement (a payslip whose status changed meanwhile is simply not touched); returns the ids moved. */
  async setStatus(ids: number[], from: PayslipStatus[], to: PayslipStatus, userId: number, paidOn?: string): Promise<number[]> {
    const change: Record<string, unknown> = { status: to, updated_at: db.fn.now() };
    if (to === 'draft') Object.assign(change, { confirmed_by: null, confirmed_at: null, paid_on: null, paid_by: null });
    if (to === 'confirmed') Object.assign(change, { confirmed_by: userId, confirmed_at: db.fn.now(), paid_on: null, paid_by: null });
    if (to === 'paid') Object.assign(change, { paid_on: paidOn, paid_by: userId });
    return (await db('payslips').whereIn('id', ids).whereIn('status', from).update(change).returning('id')).map((row) => row.id as number);
  },

  /** Deletes drafts only; returns the ids deleted. */
  async removeDrafts(ids: number[]): Promise<number[]> {
    return (await db('payslips').whereIn('id', ids).where({ status: 'draft' }).del().returning('id')).map((row) => row.id as number);
  },
};
