import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope, applyOwnOrTeam } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { LeaveBalanceRow, LeaveLedgerEntry } from '../../types/leave/leave.types.js';
import type { AdjustInput, AssignInput, BalanceQuery } from '../../validators/leave/leave.balance.validator.js';

const NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);
const COLUMNS = (): (string | Knex.Raw)[] => ['b.id', 'b.employee_id', db.raw(`${NAME} as employee_name`), 'e.badge_id', 'e.photo_url', 'b.leave_type_id', 't.name as leave_type_name', 't.payment',
  'b.assigned_days', 'b.carryforward_days', 'b.used_days', DATE('b.assigned_date', 'assigned_date'), DATE('b.carryforward_expires_on', 'carryforward_expires_on'), db.raw("to_char(b.updated_at, 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as updated_at")];

type RawBalance = Omit<LeaveBalanceRow, 'assigned_days' | 'carryforward_days' | 'used_days'> & { assigned_days: string; carryforward_days: string; used_days: string };
/** Postgres returns decimals as strings; the API speaks numbers. */
const shape = (row: RawBalance): LeaveBalanceRow => ({ ...row, assigned_days: Number(row.assigned_days), carryforward_days: Number(row.carryforward_days), used_days: Number(row.used_days) });
const base = () => db('leave_balances as b').join('employees as e', 'e.id', 'b.employee_id').join('leave_types as t', 't.id', 'b.leave_type_id').where('e.is_active', true);

/** Leave → Leave Balance and Assigned Leave: each employee's days per leave type, and the history of every change. */
export const leaveBalanceRepository = {
  /**
   * `mode` 'view' = the Leave Balance page (my own, or my team's without me); 'scope' = Assigned Leave (everyone the scope reaches, me included).
   * `ctx` carries the scope of the permission that allowed the page.
   */
  async list(filters: BalanceQuery, ctx: ScopeCtx, mode: 'view' | 'scope'): Promise<{ rows: LeaveBalanceRow[]; total: number }> {
    const query = mode === 'view' ? applyOwnOrTeam(base(), filters.view, ctx) : applyEmployeeScope(base(), 'e.id', ctx);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      query.where((condition) => condition.whereRaw(`${NAME} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.employee_id) query.where('b.employee_id', filters.employee_id);
    if (filters.leave_type_id) query.where('b.leave_type_id', filters.leave_type_id);
    const [[counted], rows] = await Promise.all([
      query.clone().count<{ count: string }[]>('b.id as count'),
      query.clone().select(COLUMNS()).orderByRaw(NAME).orderBy('e.id').orderByRaw('lower(t.name)').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: (rows as RawBalance[]).map(shape), total: Number(counted?.count ?? 0) };
  },

  async findById(id: number): Promise<LeaveBalanceRow | undefined> {
    const row = (await base().select(COLUMNS()).where('b.id', id).first()) as RawBalance | undefined;
    return row && shape(row);
  },

  /** Names of the employees (of those given) who already hold this leave type. */
  async alreadyAssigned(employeeIds: number[], leaveTypeId: number): Promise<string[]> {
    const rows = await db('leave_balances as b').join('employees as e', 'e.id', 'b.employee_id').whereIn('b.employee_id', employeeIds).where('b.leave_type_id', leaveTypeId)
      .select(db.raw(`${NAME} as name`)).orderByRaw(NAME);
    return rows.map((row) => row.name as string);
  },

  /** The ids that are active employees (so a retired or unknown id is reported, not turned into a foreign key error). */
  async activeEmployeeIds(employeeIds: number[]): Promise<number[]> {
    return db('employees').whereIn('id', employeeIds).where('is_active', true).pluck('id') as Promise<number[]>;
  },

  /** Names of the employees who are not of this gender (or have none set): who a gender-restricted leave type cannot be given to. */
  async notOfGender(employeeIds: number[], gender: 'female' | 'male'): Promise<string[]> {
    const rows = await db('employees as e').whereIn('e.id', employeeIds).whereRaw('lower(e.gender) is distinct from ?', [gender]).orderBy('e.first_name').select(db.raw(`${NAME} as name`));
    return rows.map((row) => row.name as string);
  },

  /** One balance per employee, each with its ledger rows, in one transaction. Returns the new ids. */
  async assign(input: AssignInput, userId: number): Promise<number[]> {
    return db.transaction(async (trx) => {
      const created = await trx('leave_balances').insert(input.employee_ids.map((employeeId) => ({
        employee_id: employeeId, leave_type_id: input.leave_type_id, assigned_days: input.days, carryforward_days: input.carryforward_days, used_days: 0,
        assigned_date: input.assigned_date, cycle_start: input.assigned_date, created_by: userId, updated_by: userId,
      }))).returning('id');
      const ledger = created.flatMap((balance) => [
        { balance_id: balance.id, change_days: input.days, reason: 'assigned', balance_after: input.days, note: null, actor_id: userId },
        ...(input.carryforward_days > 0 ? [{ balance_id: balance.id, change_days: input.carryforward_days, reason: 'carryforward', balance_after: input.days + input.carryforward_days, note: null, actor_id: userId }] : []),
      ]);
      await trx('leave_ledger').insert(ledger);
      return created.map((balance) => balance.id as number);
    });
  },

  /**
   * Changes the days of a balance and records the difference. The row is locked while it is read, so two people changing it at once cannot both
   * work from the old figures. Returns 'below_used' (nothing changed) when the new total would be less than what approved leave already used.
   */
  async adjust(id: number, input: AdjustInput, userId: number): Promise<'ok' | 'below_used' | 'missing'> {
    return db.transaction(async (trx) => {
      const current = await trx('leave_balances').where({ id }).forUpdate().first('assigned_days', 'carryforward_days', 'used_days');
      if (!current) return 'missing';
      const used = Number(current.used_days);
      const newTotal = input.assigned_days + input.carryforward_days;
      if (newTotal < used) return 'below_used';
      const difference = newTotal - (Number(current.assigned_days) + Number(current.carryforward_days));
      await trx('leave_balances').where({ id }).update({
        assigned_days: input.assigned_days, carryforward_days: input.carryforward_days, assigned_date: input.assigned_date, updated_by: userId, updated_at: trx.fn.now(),
      });
      if (difference !== 0) await trx('leave_ledger').insert({ balance_id: id, change_days: difference, reason: 'adjusted', balance_after: newTotal - used, note: input.note, actor_id: userId });
      return 'ok';
    });
  },

  async remove(id: number): Promise<void> {
    await db('leave_balances').where({ id }).delete();
  },

  /** The history of one balance, newest first. */
  async ledger(balanceId: number): Promise<LeaveLedgerEntry[]> {
    const rows = await db('leave_ledger as l').leftJoin('users as u', 'u.id', 'l.actor_id').where('l.balance_id', balanceId)
      .select('l.id', 'l.change_days', 'l.reason', 'l.balance_after', 'l.note', 'u.full_name as actor_name', db.raw("to_char(l.created_at, 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as created_at"))
      .orderBy('l.id', 'desc');
    return rows.map((row) => ({ ...row, change_days: Number(row.change_days), balance_after: Number(row.balance_after) })) as LeaveLedgerEntry[];
  },
};
