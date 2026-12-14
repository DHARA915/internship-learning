import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { leaveBalanceRepository as repo } from '../../repositories/leave/leave.balance.repository.js';
import { leaveTypeRepository as typeRepo } from '../../repositories/leave/leave.leaveType.repository.js';
import { adjustSchema, assignSchema, type BalanceQuery } from '../../validators/leave/leave.balance.validator.js';
import type { LeaveBalance, LeaveBalanceRow } from '../../types/leave/leave.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { GENDER_LABEL } from '../../utils/leavePolicy.js';
import { audit, invalid, leaveChanged, type Actor } from './leave.shared.js';

const keys = PERMISSION_KEYS;
const NOT_FOUND = 'Leave balance not found';

/** Nobody changes their own balance, and HR only that of people below them (HR manager: the HR executives; admin: the HR manager). See access.service.ts. */
const mayActOn = (access: ResolvedAccess, employeeId: number) => accessService.mayActOn(access, employeeId);

function toBalance(row: LeaveBalanceRow, access: ResolvedAccess): LeaveBalance {
  const others = mayActOn(access, row.employee_id);
  const total = row.assigned_days + row.carryforward_days;
  return {
    id: row.id, employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
    leave_type: { id: row.leave_type_id, name: row.leave_type_name, payment: row.payment },
    assigned_days: row.assigned_days, carryforward_days: row.carryforward_days, used_days: row.used_days, total_days: total, available_days: total - row.used_days, assigned_date: row.assigned_date, carryforward_expires_on: row.carryforward_expires_on,
    // A balance that approved leave has used is kept (its history matters); HR can lower it down to what was used.
    can: { edit: others && accessService.can(access, keys.assignedLeave.edit), delete: others && row.used_days === 0 && accessService.can(access, keys.assignedLeave.delete) },
  };
}

/** Carried-forward days must match the leave type: none when it carries nothing over, never more than its carry-forward limit. */
function carryProblem(leaveType: { name: string; carryforward: string; carryforward_max: number | null }, days: number): string | null {
  if (days <= 0) return null;
  if (leaveType.carryforward === 'none') return `${leaveType.name} does not carry days forward, so carry forward days must be 0`;
  if (leaveType.carryforward_max !== null && days > leaveType.carryforward_max) return `${leaveType.name} carries forward at most ${leaveType.carryforward_max} days`;
  return null;
}

async function findOr404(id: number) {
  const balance = await repo.findById(id);
  if (!balance) throw AppError.notFound(NOT_FOUND);
  return balance;
}

/** Who may see one balance (and its history): its owner, someone whose Leave Balance or Assigned Leave scope reaches the owner. Anyone else gets "not found". */
async function assertVisible(access: ResolvedAccess, employeeId: number) {
  for (const key of [keys.leaveBalance.view, keys.assignedLeave.view]) {
    if (!accessService.can(access, key)) continue;
    try { await accessService.requireReach(access, key, [employeeId]); return; } catch { /* try the next permission */ }
  }
  throw AppError.notFound(NOT_FOUND);
}

/**
 * Leave → Leave Balance (everyone, by scope) and Assigned Leave (HR, who give leave days to employees).
 * One balance per employee and leave type; every change leaves a row in the ledger.
 */
export const leaveBalanceService = {
  /** Leave Balance page: `own` = my balances, `team` = the people my scope reaches without me (a plain employee has no team tab). */
  async list(access: ResolvedAccess, query: BalanceQuery) {
    const ctx = accessService.require(access, keys.leaveBalance.view);
    if (query.view === 'team' && ctx.scope === 'own') throw AppError.forbidden();
    const { rows, total } = await repo.list(query, ctx, 'view');
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toBalance(row, access)), total, page: query.page, per_page: query.per_page };
  },

  /** Assigned Leave page: every balance the scope reaches, me included. */
  async listAssigned(access: ResolvedAccess, query: BalanceQuery) {
    const ctx = accessService.require(access, keys.assignedLeave.view);
    const { rows, total } = await repo.list(query, ctx, 'scope');
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toBalance(row, access)), total, page: query.page, per_page: query.per_page };
  },

  /** The ledger history (reset, carryforward, used, refunded, ...) of one balance, visible to its owner or whoever's scope reaches them. */
  async ledger(access: ResolvedAccess, id: number) {
    const balance = await findOr404(id);
    await assertVisible(access, balance.employee_id);
    return { data: await repo.ledger(id) };
  },

  /** Gives the same days of one leave type to one or many employees (one balance each). Nobody gets the same leave type twice. */
  async assign(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.assignedLeave.create);
    const input = assignSchema.parse(body);
    await accessService.requireReach(actor.access, keys.assignedLeave.create, input.employee_ids);
    await accessService.assertMayActOn(actor.access, input.employee_ids, 'assign leave to');
    const errors: Record<string, string> = {};
    const leaveType = await typeRepo.findById(input.leave_type_id);
    if (!leaveType) errors.leave_type_id = 'This leave type no longer exists';
    else if (!leaveType.is_active) errors.leave_type_id = 'This leave type is archived';
    else if (leaveType.total_days <= 0) errors.leave_type_id = 'This leave type has no yearly limit, so it needs no balance';
    if (leaveType && !errors.leave_type_id) { const problem = carryProblem(leaveType, input.carryforward_days); if (problem) errors.carryforward_days = problem; }
    if (leaveType && leaveType.eligible_gender !== 'all' && !errors.leave_type_id) {
      const names = await repo.notOfGender(input.employee_ids, leaveType.eligible_gender);
      if (names.length) errors.employee_ids = `${leaveType.name} is open to ${GENDER_LABEL[leaveType.eligible_gender]} only, so it cannot be given to ${names.slice(0, 5).join(', ')}${names.length > 5 ? ` and ${names.length - 5} more` : ''}.`;
    }
    const active = new Set(await repo.activeEmployeeIds(input.employee_ids));
    if (input.employee_ids.some((employeeId) => !active.has(employeeId))) errors.employee_ids = 'Some chosen employees are no longer active';
    else if (!actor.access.all && input.employee_ids.includes(actor.access.employeeId ?? 0)) errors.employee_ids = 'You cannot assign leave to yourself. Ask another HR person.';
    else if (leaveType) {
      const already = await repo.alreadyAssigned(input.employee_ids, input.leave_type_id);
      if (already.length) errors.employee_ids = `${already.slice(0, 5).join(', ')}${already.length > 5 ? ` and ${already.length - 5} more` : ''} already ${already.length === 1 ? 'has' : 'have'} ${leaveType.name}. Edit their balance instead.`;
    }
    if (Object.keys(errors).length) throw invalid(errors);
    const ids = await repo.assign(input, actor.userId);
    await audit(actor, 'assigned_leave', 'assign', null, { leave_type: leaveType?.name, employees: ids.length, days: input.days, carryforward_days: input.carryforward_days });
    leaveChanged();
    return { created: ids.length, ids };
  },

  /** Changes the days of one balance. It can go down to what has been used, never below. */
  async adjust(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.assignedLeave.edit);
    const balance = await findOr404(id);
    await accessService.requireReach(actor.access, keys.assignedLeave.edit, [balance.employee_id]);
    await accessService.assertMayActOn(actor.access, [balance.employee_id], 'change the leave balance of');
    const input = adjustSchema.parse(body);
    // Only a changed figure is checked against the type: a balance kept from before the type's carry-forward settings changed can still be edited.
    const leaveType = input.carryforward_days !== balance.carryforward_days ? await typeRepo.findById(balance.leave_type_id) : undefined;
    const problem = leaveType ? carryProblem(leaveType, input.carryforward_days) : null;
    if (problem) throw invalid({ carryforward_days: problem });
    const outcome = await repo.adjust(id, input, actor.userId);
    if (outcome === 'missing') throw AppError.notFound(NOT_FOUND);
    if (outcome === 'below_used') throw invalid({ assigned_days: `${balance.used_days} days have already been used, so the total cannot be less than that` });
    await audit(actor, 'assigned_leave', 'adjust', id, { employee_id: balance.employee_id, leave_type: balance.leave_type_name, from: balance.assigned_days + balance.carryforward_days, to: input.assigned_days + input.carryforward_days });
    leaveChanged();
    return toBalance(await findOr404(id), actor.access);
  },

  /** What deleting this (unused) balance would take with it: its ledger history. */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, keys.assignedLeave.delete);
    const balance = await findOr404(id);
    await accessService.requireReach(access, keys.assignedLeave.delete, [balance.employee_id]);
    const ledger = await repo.ledger(id);
    return {
      record_label: `${balance.employee_name} — ${balance.leave_type_name}`,
      blocked: [],
      related: [{ key: 'ledger', label: 'Ledger History', count: ledger.length }],
    };
  },

  /** Removes a balance that nothing has used. One with leave taken is kept: lower it instead. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.assignedLeave.delete);
    const balance = await findOr404(id);
    await accessService.requireReach(actor.access, keys.assignedLeave.delete, [balance.employee_id]);
    await accessService.assertMayActOn(actor.access, [balance.employee_id], 'delete the leave balance of');
    if (balance.used_days > 0) throw AppError.conflict(`${balance.used_days} days have already been used from this balance, so it cannot be deleted. Lower it instead.`);
    await repo.remove(id);
    await audit(actor, 'assigned_leave', 'delete', id, { employee_id: balance.employee_id, leave_type: balance.leave_type_name });
    leaveChanged();
    return { id };
  },
};
