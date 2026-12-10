import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { ResetRule } from '../../utils/leaveCycle.js';

export interface CycleType extends ResetRule { id: number; name: string; total_days: number; carryforward: 'none' | 'carry' | 'carry_expire'; carryforward_max: number | null; carryforward_expire_months: number | null }
export interface CycleBalance { id: number; employee_id: number; assigned_days: number; carryforward_days: number; used_days: number; cycle_start: string }
export interface ExpiringBalance { id: number; carryforward_days: number; used_days: number }

const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);

/** Leave → balance cycles: which balances are due a reset or an expiry, and the writes (always inside the caller's transaction). */
export const leaveCycleRepository = {
  transaction<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return db.transaction(work);
  },

  /** Active leave types that have a yearly limit and reset. */
  async resettingTypes(): Promise<CycleType[]> {
    const rows = await db('leave_types').where('is_active', true).andWhere('total_days', '>', 0).whereNot('reset_period', 'none')
      .select('id', 'name', 'total_days', 'reset_period', 'reset_month', 'reset_day', 'carryforward', 'carryforward_max', 'carryforward_expire_months');
    return rows.map((row) => ({ ...row, total_days: Number(row.total_days), carryforward_max: row.carryforward_max === null ? null : Number(row.carryforward_max) }));
  },

  /** Balances of active employees whose cycle began before `resetDate`. */
  async dueForReset(leaveTypeId: number, resetDate: string): Promise<number[]> {
    return db('leave_balances as b').join('employees as e', 'e.id', 'b.employee_id').where('b.leave_type_id', leaveTypeId).andWhere('e.is_active', true)
      .andWhere('b.cycle_start', '<', resetDate).pluck('b.id') as Promise<number[]>;
  },

  /** The balance, locked until the transaction ends (the job and an HR edit cannot both change it). */
  async lock(balanceId: number, trx: Knex.Transaction): Promise<CycleBalance | undefined> {
    const row = await trx('leave_balances').where({ id: balanceId }).forUpdate().select('id', 'employee_id', 'assigned_days', 'carryforward_days', 'used_days', DATE('cycle_start', 'cycle_start')).first();
    return row ? { ...row, assigned_days: Number(row.assigned_days), carryforward_days: Number(row.carryforward_days), used_days: Number(row.used_days) } : undefined;
  },

  /** Approved days of this type that start on or after `from` (already spent from the balance, but belonging to the new cycle). */
  async approvedDaysFrom(employeeId: number, leaveTypeId: number, from: string, trx: Knex.Transaction): Promise<number> {
    const [row] = await trx('leave_requests').where({ employee_id: employeeId, leave_type_id: leaveTypeId, status: 'approved' }).andWhere('start_date', '>=', from).sum<{ sum: string | null }[]>('days as sum');
    return Number(row?.sum ?? 0);
  },

  async writeCycle(balanceId: number, values: { assigned_days: number; carryforward_days: number; used_days: number; cycle_start: string; carryforward_expires_on: string | null }, trx: Knex.Transaction): Promise<void> {
    await trx('leave_balances').where({ id: balanceId }).update({ ...values, updated_at: trx.fn.now() });
  },

  async addLedger(rows: { balance_id: number; change_days: number; reason: string; balance_after: number; note: string }[], trx: Knex.Transaction): Promise<void> {
    if (rows.length) await trx('leave_ledger').insert(rows.map((row) => ({ ...row, actor_id: null })));
  },

  /** Balances whose carried-forward days are due to expire on or before `today`. */
  async expiring(today: string): Promise<number[]> {
    return db('leave_balances').where('carryforward_days', '>', 0).whereNotNull('carryforward_expires_on').andWhere('carryforward_expires_on', '<=', today).pluck('id') as Promise<number[]>;
  },

  async lockExpiring(balanceId: number, trx: Knex.Transaction): Promise<ExpiringBalance | undefined> {
    const row = await trx('leave_balances').where({ id: balanceId }).andWhere('carryforward_days', '>', 0).forUpdate().select('id', 'carryforward_days', 'used_days').first();
    return row ? { id: row.id, carryforward_days: Number(row.carryforward_days), used_days: Number(row.used_days) } : undefined;
  },

  /** Sets the carried-forward days after an expiry; returns what is available now. */
  async writeExpiry(balanceId: number, carryforwardDays: number, trx: Knex.Transaction): Promise<number> {
    const [row] = await trx('leave_balances').where({ id: balanceId }).update({ carryforward_days: carryforwardDays, carryforward_expires_on: null, updated_at: trx.fn.now() }).returning(['assigned_days', 'used_days']);
    return Number(row.assigned_days) + carryforwardDays - Number(row.used_days);
  },
};
