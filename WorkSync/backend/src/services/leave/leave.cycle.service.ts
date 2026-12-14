import { logger } from '../../config/logger.js';
import { leaveChanged } from './leave.shared.js';
import { dayOf } from '../../utils/companyTime.js';
import { addMonths, latestResetDate } from '../../utils/leaveCycle.js';
import { leaveCycleRepository as repo, type CycleBalance, type CycleType } from '../../repositories/leave/leave.cycle.repository.js';

const round = (days: number) => Math.round(days * 10) / 10;
const plural = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** What a balance looks like after its cycle ends, and the ledger rows that explain it (pure, so the rules are easy to test). */
export function nextCycle(balance: CycleBalance, type: CycleType, resetDate: string, bookedInNewCycle: number) {
  // Leave already approved for dates inside the new cycle was spent from the old figures; it belongs to the new cycle, so it does not shrink what carries over.
  const left = Math.max(0, round(balance.assigned_days + balance.carryforward_days - (balance.used_days - bookedInNewCycle)));
  const carry = type.carryforward === 'none' ? 0 : round(Math.min(left, type.carryforward_max ?? 0));
  const expires = carry > 0 && type.carryforward === 'carry_expire' && type.carryforward_expire_months ? addMonths(resetDate, type.carryforward_expire_months) : null;
  const available = round(balance.assigned_days + balance.carryforward_days - balance.used_days);
  const ledger = [
    { change_days: -available, reason: 'reset', balance_after: 0, note: `Cycle ended with ${plural(Math.max(0, available))} left` },
    { change_days: type.total_days, reason: 'reset', balance_after: type.total_days, note: `New cycle from ${resetDate}: ${plural(type.total_days)}` },
    ...(carry > 0 ? [{ change_days: carry, reason: 'carryforward', balance_after: round(type.total_days + carry), note: expires ? `Carried forward, expires ${expires}` : 'Carried forward' }] : []),
    ...(bookedInNewCycle > 0 ? [{ change_days: -bookedInNewCycle, reason: 'used', balance_after: round(type.total_days + carry - bookedInNewCycle), note: 'Leave already approved in this cycle' }] : []),
  ];
  return { assigned_days: type.total_days, carryforward_days: carry, used_days: bookedInNewCycle, carryforward_expires_on: expires, ledger };
}

/**
 * The balance reset and carry-forward job. When a leave type's reset date passes, every balance of that type starts a new cycle: the days go back to the
 * type's yearly limit, what is left carries over (up to the type's limit, with an optional expiry) and the used days start again. Carried-forward days that
 * reach their expiry date and were not used are taken off. Each balance is handled in its own transaction with the row locked, and every change is in the ledger.
 */
export const leaveCycleService = {
  /** Runs the job: expires carried-forward days past their date, then resets every balance whose type's reset date has passed. */
  async run(now = new Date()): Promise<{ reset: number; expired: number }> {
    const today = dayOf(now);
    let reset = 0;
    let expired = 0;
    for (const balanceId of await repo.expiring(today)) expired += (await this.expire(balanceId)) ? 1 : 0;
    for (const type of await repo.resettingTypes()) {
      const resetDate = latestResetDate(type, today);
      if (!resetDate) continue;
      for (const balanceId of await repo.dueForReset(type.id, resetDate)) {
        try { reset += (await this.reset(balanceId, type, resetDate)) ? 1 : 0; } catch (err) { logger.error({ err, balanceId }, 'Leave balance reset failed'); }
      }
    }
    if (reset || expired) leaveChanged();
    return { reset, expired };
  },

  /** Start a new cycle for one balance. False when another run got there first. */
  async reset(balanceId: number, type: CycleType, resetDate: string): Promise<boolean> {
    return repo.transaction(async (trx) => {
      const balance = await repo.lock(balanceId, trx);
      if (!balance || balance.cycle_start >= resetDate) return false;
      const result = nextCycle(balance, type, resetDate, await repo.approvedDaysFrom(balance.employee_id, type.id, resetDate, trx));
      await repo.writeCycle(balanceId, { assigned_days: result.assigned_days, carryforward_days: result.carryforward_days, used_days: result.used_days, cycle_start: resetDate, carryforward_expires_on: result.carryforward_expires_on }, trx);
      await repo.addLedger(result.ledger.map((row) => ({ balance_id: balanceId, ...row })), trx);
      return true;
    });
  },

  /** Take off the carried-forward days nobody used (leave is taken from the carried days first). False when nothing was left to expire. */
  async expire(balanceId: number): Promise<boolean> {
    return repo.transaction(async (trx) => {
      const balance = await repo.lockExpiring(balanceId, trx);
      if (!balance) return false;
      const unused = round(Math.max(0, balance.carryforward_days - balance.used_days));
      const available = await repo.writeExpiry(balanceId, round(balance.carryforward_days - unused), trx);
      if (unused > 0) await repo.addLedger([{ balance_id: balanceId, change_days: -unused, reason: 'adjusted', balance_after: round(available), note: 'Carried-forward days expired' }], trx);
      return unused > 0;
    });
  },
};
