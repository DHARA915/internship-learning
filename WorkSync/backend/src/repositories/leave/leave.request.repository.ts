import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { HolidayDates, WeeklyOffRule } from '../../utils/leaveCalendar.js';

/** A holiday that applies to the employee, with its name for messages. */
export type NamedHoliday = HolidayDates & { name: string };
import type { LeaveBreakdown, LeaveRequestRow, LeaveRequestStatus } from '../../types/leave/leave.types.js';
import type { ApprovalQuery } from '../../validators/leave/leave.approval.validator.js';
import type { MyRequestQuery } from '../../validators/leave/leave.request.validator.js';

/** A query runs on the plain connection, or inside a transaction when a rule must read and write under one lock. */
export type Executor = Knex | Knex.Transaction;
/** The plain connection, for the checks that only read. */
export const connection: Executor = db;

const NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
const STAMP = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ${alias}`);
const COLUMNS = (): (string | Knex.Raw)[] => ['r.id', 'r.employee_id', db.raw(`${NAME} as employee_name`), 'e.badge_id', 'e.photo_url', 'r.leave_type_id', 't.name as leave_type_name', 't.payment',
  DATE('r.start_date', 'start_date'), DATE('r.end_date', 'end_date'), 'r.start_breakdown', 'r.end_breakdown', 'r.days', 'r.description', 'r.attachment_url', 'r.attachment_name', 'r.status',
  'u.full_name as decided_by_name', STAMP('r.decided_at', 'decided_at'), 'r.decision_reason', STAMP('r.created_at', 'created_at')];
type RawRequest = Omit<LeaveRequestRow, 'days'> & { days: string };
const shape = (row: RawRequest): LeaveRequestRow => ({ ...row, days: Number(row.days) });
const base = (executor: Executor) => executor('leave_requests as r').join('employees as e', 'e.id', 'r.employee_id').join('leave_types as t', 't.id', 'r.leave_type_id').leftJoin('users as u', 'u.id', 'r.decided_by');

export interface EmployeeContext { is_active: boolean; gender: string | null; date_joining: string | null; department_id: number | null; job_position_id: number | null; company_id: number | null }
export interface RestrictedPeriodHit { id: number; title: string; start_date: string; end_date: string; allowed_leave_type_ids: number[] }
export interface OccupiedSpan { id: number; start_date: string; end_date: string; start_breakdown: LeaveBreakdown; end_breakdown: LeaveBreakdown; leave_type_name: string }
export interface RequestInsert {
  employee_id: number; leave_type_id: number; start_date: string; end_date: string; start_breakdown: LeaveBreakdown; end_breakdown: LeaveBreakdown; days: number; description: string;
  attachment_url?: string | null; attachment_name?: string | null; status: LeaveRequestStatus; decided_by?: number | null; decided_at?: Date | null; decision_reason?: string | null;
}

/** Leave → My Leave Requests: an employee's requests, what a request needs to be checked against, and the balance moves (used / refunded). */
export const leaveRequestRepository = {
  transaction<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return db.transaction(work);
  },

  async list(employeeId: number, filters: MyRequestQuery): Promise<{ rows: LeaveRequestRow[]; total: number }> {
    const query = base(db).where('r.employee_id', employeeId);
    if (filters.status) query.where('r.status', filters.status);
    if (filters.leave_type_id) query.where('r.leave_type_id', filters.leave_type_id);
    if (filters.date_from) query.where('r.end_date', '>=', filters.date_from);
    if (filters.date_to) query.where('r.start_date', '<=', filters.date_to);
    const [[counted], rows] = await Promise.all([
      query.clone().count<{ count: string }[]>('r.id as count'),
      query.clone().select(COLUMNS()).orderBy('r.start_date', 'desc').orderBy('r.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: (rows as RawRequest[]).map(shape), total: Number(counted?.count ?? 0) };
  },

  /**
   * Leave Requests (the approver's list): the requests of the people the scope reaches, never the approver's own (those are in My Leave Requests).
   * Waiting requests come first, then the newest dates.
   */
  async listInScope(filters: ApprovalQuery, ctx: ScopeCtx, selfId: number | null): Promise<{ rows: LeaveRequestRow[]; total: number }> {
    const query = applyEmployeeScope(base(db).where('e.is_active', true), 'e.id', ctx);
    if (selfId !== null) query.whereNot('r.employee_id', selfId);
    if (filters.status) query.where('r.status', filters.status);
    if (filters.leave_type_id) query.where('r.leave_type_id', filters.leave_type_id);
    if (filters.employee_id) query.where('r.employee_id', filters.employee_id);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      query.where((condition) => condition.whereRaw(`${NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.date_from) query.where('r.end_date', '>=', filters.date_from);
    if (filters.date_to) query.where('r.start_date', '<=', filters.date_to);
    const [[counted], rows] = await Promise.all([
      query.clone().count<{ count: string }[]>('r.id as count'),
      query.clone().select(COLUMNS()).orderByRaw("(r.status = 'requested') desc").orderBy('r.start_date', 'desc').orderBy('r.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: (rows as RawRequest[]).map(shape), total: Number(counted?.count ?? 0) };
  },

  /** Colleagues of the employee's department on approved leave while this one runs (their names, a few). */
  async onLeaveToo(employeeId: number, from: string, to: string, limit = 5): Promise<string[]> {
    const rows = await db('leave_requests as r').join('employees as e', 'e.id', 'r.employee_id').join('employee_work_info as w', 'w.employee_id', 'e.id')
      .where('r.status', 'approved').whereNot('r.employee_id', employeeId).where('r.start_date', '<=', to).andWhere('r.end_date', '>=', from).where('e.is_active', true)
      .whereRaw('w.department_id is not null and w.department_id = (select department_id from employee_work_info where employee_id = ?)', [employeeId])
      .distinct(db.raw(`${NAME} as name`)).orderBy('name').limit(limit);
    return rows.map((row) => row.name as string);
  },

  async findById(id: number, executor: Executor = db): Promise<LeaveRequestRow | undefined> {
    const row = (await base(executor).select(COLUMNS()).where('r.id', id).first()) as RawRequest | undefined;
    return row && shape(row);
  },

  /** The employee's company, department and job position decide which weekly offs, holidays and restricted periods apply to them. */
  async employeeContext(employeeId: number, executor: Executor = db): Promise<EmployeeContext | undefined> {
    return executor('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.id', employeeId)
      .first('e.is_active', 'e.gender', DATE('w.date_joining', 'date_joining'), 'w.department_id', 'w.job_position_id', 'w.company_id') as Promise<EmployeeContext | undefined>;
  },

  /** The company's weekly offs that apply to this company (a rule for no company applies to all). */
  async weeklyOffs(companyId: number | null, executor: Executor = db): Promise<WeeklyOffRule[]> {
    return executor('company_leaves').where((condition) => condition.whereNull('company_id').orWhere('company_id', companyId ?? 0)).select('weekday', 'week_of_month') as Promise<WeeklyOffRule[]>;
  },

  /** Holidays that can touch the dates and are for this employee: for everyone, or naming them, their department or their job position. */
  async holidays(context: EmployeeContext, employeeId: number, from: string, to: string, executor: Executor = db): Promise<NamedHoliday[]> {
    return executor('holidays as h').where((condition) => condition.whereNull('h.company_id').orWhere('h.company_id', context.company_id ?? 0))
      .andWhere((condition) => condition.where('h.is_recurring', true).orWhere((range) => range.where('h.start_date', '<=', to).andWhere('h.end_date', '>=', from)))
      .andWhere((condition) => condition.where('h.is_for_all', true).orWhereExists(
        executor('holiday_audiences as a').select(executor.raw('1')).whereRaw('a.holiday_id = h.id').andWhere((audience) => audience.where('a.employee_id', employeeId)
          .orWhere('a.department_id', context.department_id ?? 0).orWhere('a.job_position_id', context.job_position_id ?? 0))))
      .select(DATE('h.start_date', 'start_date'), DATE('h.end_date', 'end_date'), 'h.is_recurring', 'h.name') as Promise<NamedHoliday[]>;
  },

  /** Restricted periods that touch the dates and apply to this employee (their department and job position are chosen, or none is). */
  async restrictedPeriods(context: EmployeeContext, from: string, to: string, executor: Executor = db): Promise<RestrictedPeriodHit[]> {
    return executor('restricted_periods as p').where('p.start_date', '<=', to).andWhere('p.end_date', '>=', from)
      .andWhere((condition) => condition.whereNotExists(executor('restricted_period_departments as d').select(executor.raw('1')).whereRaw('d.period_id = p.id'))
        .orWhereExists(executor('restricted_period_departments as d').select(executor.raw('1')).whereRaw('d.period_id = p.id').andWhere('d.department_id', context.department_id ?? 0)))
      .andWhere((condition) => condition.whereNotExists(executor('restricted_period_job_positions as j').select(executor.raw('1')).whereRaw('j.period_id = p.id'))
        .orWhereExists(executor('restricted_period_job_positions as j').select(executor.raw('1')).whereRaw('j.period_id = p.id').andWhere('j.job_position_id', context.job_position_id ?? 0)))
      .select('p.id', 'p.title', DATE('p.start_date', 'start_date'), DATE('p.end_date', 'end_date'),
        executor.raw('array(select leave_type_id from restricted_period_leave_types where period_id = p.id) as allowed_leave_type_ids')) as Promise<RestrictedPeriodHit[]>;
  },

  /** The employee's other requests (waiting or approved) that touch the dates. */
  async occupied(employeeId: number, from: string, to: string, exceptId: number | undefined, executor: Executor = db): Promise<OccupiedSpan[]> {
    const query = executor('leave_requests as r').join('leave_types as t', 't.id', 'r.leave_type_id').where('r.employee_id', employeeId).whereIn('r.status', ['requested', 'approved'])
      .andWhere('r.start_date', '<=', to).andWhere('r.end_date', '>=', from);
    if (exceptId) query.whereNot('r.id', exceptId);
    return query.select('r.id', DATE('r.start_date', 'start_date'), DATE('r.end_date', 'end_date'), 'r.start_breakdown', 'r.end_breakdown', 't.name as leave_type_name') as Promise<OccupiedSpan[]>;
  },

  /** The employee's leave of one type (waiting or approved) that touches these dates: what a monthly limit counts. */
  async ofTypeBetween(employeeId: number, leaveTypeId: number, from: string, to: string, exceptId: number | undefined, executor: Executor = db): Promise<Omit<OccupiedSpan, 'leave_type_name'>[]> {
    const query = executor('leave_requests as r').where('r.employee_id', employeeId).where('r.leave_type_id', leaveTypeId).whereIn('r.status', ['requested', 'approved'])
      .andWhere('r.start_date', '<=', to).andWhere('r.end_date', '>=', from);
    if (exceptId) query.whereNot('r.id', exceptId);
    return query.select('r.id', DATE('r.start_date', 'start_date'), DATE('r.end_date', 'end_date'), 'r.start_breakdown', 'r.end_breakdown') as Promise<Omit<OccupiedSpan, 'leave_type_name'>[]>;
  },

  /** The employee's balance of one leave type, locked until the transaction ends so two requests cannot spend the same days. */
  async lockBalance(employeeId: number, leaveTypeId: number, trx: Knex.Transaction): Promise<{ id: number; total_days: number; used_days: number } | undefined> {
    const row = await trx('leave_balances').where({ employee_id: employeeId, leave_type_id: leaveTypeId }).forUpdate().first('id', 'assigned_days', 'carryforward_days', 'used_days');
    return row && { id: row.id, total_days: Number(row.assigned_days) + Number(row.carryforward_days), used_days: Number(row.used_days) };
  },

  /** The employee's balance of a leave type (a plain read: use `lockBalance` when it is about to change). */
  async balanceOf(employeeId: number, leaveTypeId: number, executor: Executor = db): Promise<{ id: number; total_days: number; used_days: number } | undefined> {
    const row = await executor('leave_balances').where({ employee_id: employeeId, leave_type_id: leaveTypeId }).first('id', 'assigned_days', 'carryforward_days', 'used_days');
    return row && { id: row.id, total_days: Number(row.assigned_days) + Number(row.carryforward_days), used_days: Number(row.used_days) };
  },

  /** The request's status, locked until the transaction ends (two cancel clicks, or a cancel and a decision, cannot both act on it). */
  async lockStatus(id: number, trx: Knex.Transaction): Promise<LeaveRequestStatus | undefined> {
    const row = await trx('leave_requests').where({ id }).forUpdate().first('status');
    return row?.status as LeaveRequestStatus | undefined;
  },

  /** Days of this leave type that the employee's waiting requests hold back. */
  async waitingDays(employeeId: number, leaveTypeId: number, exceptId: number | undefined, executor: Executor = db): Promise<number> {
    const query = executor('leave_requests').where({ employee_id: employeeId, leave_type_id: leaveTypeId, status: 'requested' });
    if (exceptId) query.whereNot('id', exceptId);
    const [row] = await query.sum<{ sum: string | null }[]>('days as sum');
    return Number(row?.sum ?? 0);
  },

  async insert(row: RequestInsert, trx: Knex.Transaction): Promise<number> {
    const [created] = await trx('leave_requests').insert(row).returning('id');
    return created.id as number;
  },

  async update(id: number, row: Partial<RequestInsert> & { updated_at?: Date }, trx: Knex.Transaction): Promise<void> {
    await trx('leave_requests').where({ id }).update({ ...row, updated_at: trx.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('leave_requests').where({ id }).delete();
  },

  /** Takes the request's days from the balance and records it in the ledger. Used when a request is approved. */
  async deduct(request: Pick<LeaveRequestRow, 'id' | 'employee_id' | 'leave_type_id' | 'days' | 'start_date' | 'end_date'>, actorUserId: number | null, trx: Knex.Transaction): Promise<void> {
    await move(request, -request.days, 'used', actorUserId, trx);
  },

  /** Gives the days of a cancelled approved request back to the balance, with a ledger row. */
  async refund(request: Pick<LeaveRequestRow, 'id' | 'employee_id' | 'leave_type_id' | 'days' | 'start_date' | 'end_date'>, actorUserId: number | null, trx: Knex.Transaction): Promise<void> {
    await move(request, request.days, 'refunded', actorUserId, trx);
  },

  /** Who owns an attachment file (for the download check): the employee of the request that holds it. */
  async attachmentOwner(url: string): Promise<number | undefined> {
    const row = await db('leave_requests').where({ attachment_url: url }).first('employee_id');
    return row?.employee_id as number | undefined;
  },
};

/** `change` is signed: - takes days from the balance (used goes up), + gives them back. A type without a balance (no yearly limit) has nothing to move. */
async function move(request: Pick<LeaveRequestRow, 'id' | 'employee_id' | 'leave_type_id' | 'start_date' | 'end_date'>, change: number, reason: 'used' | 'refunded', actorUserId: number | null, trx: Knex.Transaction) {
  const balance = await trx('leave_balances').where({ employee_id: request.employee_id, leave_type_id: request.leave_type_id }).forUpdate().first('id', 'assigned_days', 'carryforward_days', 'used_days');
  if (!balance) return;
  const used = Number(balance.used_days) - change;
  await trx('leave_balances').where({ id: balance.id }).update({ used_days: used, updated_at: trx.fn.now() });
  await trx('leave_ledger').insert({
    balance_id: balance.id, change_days: change, reason, balance_after: Number(balance.assigned_days) + Number(balance.carryforward_days) - used,
    note: `${request.start_date} to ${request.end_date}`, actor_id: actorUserId, request_id: request.id,
  });
}
