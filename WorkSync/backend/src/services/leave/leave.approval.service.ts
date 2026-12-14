import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { connection, leaveRequestRepository as repo } from '../../repositories/leave/leave.request.repository.js';
import { leaveTypeRepository as typeRepo } from '../../repositories/leave/leave.leaveType.repository.js';
import type { ApprovalQuery } from '../../validators/leave/leave.approval.validator.js';
import type { LeaveApprovalDetail, LeaveApprovalRequest, LeaveRequestRow } from '../../types/leave/leave.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { shapeRequest } from './leave.request.mapper.js';
import { requestPolicyProblem } from './leave.policy.service.js';
import { companyToday } from '../../utils/companyTime.js';
import { audit, leaveChanged, type Actor } from './leave.shared.js';

const keys = PERMISSION_KEYS.leaveRequest;
const NOT_FOUND = 'Leave request not found';
const plural = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** Nobody decides their own leave, except Super Admin. */
const decidesOwn = (access: ResolvedAccess, employeeId: number) => !access.all && access.employeeId === employeeId;

function toApproval(row: LeaveRequestRow, access: ResolvedAccess): LeaveApprovalRequest {
  // Not your own, and (HR) only people below you on the HR ladder: see access.service.ts.
  const others = accessService.mayActOn(access, row.employee_id);
  const waiting = row.status === 'requested';
  const started = row.start_date <= companyToday();
  return {
    ...shapeRequest(row),
    can: {
      approve: others && waiting && accessService.can(access, keys.approve),
      // Reject also stops approved leave that has not started (its days go back); once it has started only HR can cancel it.
      reject: others && (waiting || (row.status === 'approved' && !started)) && accessService.can(access, keys.approve),
      cancel: others && started && row.status === 'approved' && accessService.can(access, keys.edit),
    },
  };
}

/** The request, if the signed-in approver's scope reaches its employee (anything else is "not found"). Leave of the approver's own is never here. */
async function findInScope(access: ResolvedAccess, id: number, key: string): Promise<LeaveRequestRow> {
  accessService.require(access, key);
  const request = await repo.findById(id);
  if (!request || decidesOwn(access, request.employee_id)) throw AppError.notFound(NOT_FOUND);
  try { await accessService.requireReach(access, key, [request.employee_id]); } catch { throw AppError.notFound(NOT_FOUND); }
  return request;
}

/**
 * Leave → Leave Requests: whoever holds the approve permission for the employee (their reporting manager, HR) decides. Approving spends the days from the
 * balance in one transaction with the row locked, and checks the balance again at that moment (HR may have lowered it since the request was made).
 * Rejecting needs a reason and also stops approved leave that has not started (its days go back); HR cancels leave that has already started.
 */
/** Says what happened to a request that was decided or withdrawn while the approver still had it open. */
const alreadyClosed = (status: string | undefined, employeeName: string) =>
  status === 'cancelled' ? `${employeeName} already cancelled this request, so there is nothing to decide. Reload the list to see the current status.`
    : `This request was already ${status ?? 'closed'}, so it cannot be decided again. Reload the list to see the current status.`;

/** Leave → Leave Requests: the approver's list and decisions (approve / reject / cancel) for other employees' leave. */
export const leaveApprovalService = {
  /** Lists requests within the approver's scope (reporting manager = direct reports, HR = all); a person's own requests never appear here. */
  async list(access: ResolvedAccess, query: ApprovalQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.listInScope(query, ctx, access.employeeId);
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toApproval(row, access)), total, page: query.page, per_page: query.per_page };
  },

  /** One request with what a decision needs: the employee's balance of this type, and who else is off. */
  async get(access: ResolvedAccess, id: number): Promise<LeaveApprovalDetail> {
    const request = await findInScope(access, id, keys.view);
    await accessService.preloadRanks([request.employee_id]);
    const leaveType = await typeRepo.findById(request.leave_type_id);
    const [balance, waiting, onLeaveToo] = await Promise.all([
      leaveType && leaveType.total_days > 0 ? repo.balanceOf(request.employee_id, request.leave_type_id) : undefined,
      repo.waitingDays(request.employee_id, request.leave_type_id, request.id),
      repo.onLeaveToo(request.employee_id, request.start_date, request.end_date),
    ]);
    return {
      ...toApproval(request, access),
      balance: balance ? { total_days: balance.total_days, used_days: balance.used_days, available_days: balance.total_days - balance.used_days, waiting_days: waiting } : null,
      on_leave_too: onLeaveToo,
      policy_problem: request.status === 'requested' && leaveType ? await requestPolicyProblem(connection, request, leaveType) : null,
    };
  },

  /** Approve a waiting request: its days come off the balance (the balance must still cover them). */
  async approve(actor: Actor, id: number, note: string | null = null) {
    const request = await findInScope(actor.access, id, keys.approve);
    await accessService.assertMayActOn(actor.access, [request.employee_id], 'decide the leave of');
    await repo.transaction(async (trx) => {
      const status = await repo.lockStatus(id, trx);
      if (status !== 'requested') throw AppError.conflict(alreadyClosed(status, request.employee_name));
      const leaveType = await typeRepo.findById(request.leave_type_id);
      // The type's rules can be edited while a request waits: it is approved only if it still follows them.
      const outdated = leaveType ? await requestPolicyProblem(trx, request, leaveType) : null;
      if (outdated) throw AppError.conflict(`This request no longer follows the rules of ${leaveType?.name}: ${outdated} Reject it, or ask ${request.employee_name} to apply again.`);
      if (leaveType && leaveType.total_days > 0) {
        const balance = await repo.lockBalance(request.employee_id, leaveType.id, trx);
        if (!balance) throw AppError.conflict(`${request.employee_name} has no ${leaveType.name} balance. Add days in Assigned Leave first.`);
        const free = balance.total_days - balance.used_days;
        if (request.days > free) throw AppError.conflict(`${request.employee_name} has only ${plural(free)} left of ${leaveType.name}, so ${plural(request.days)} cannot be approved. Reject it, or add days in Assigned Leave.`);
      }
      await repo.deduct(request, actor.userId, trx);
      await repo.update(id, { status: 'approved', decided_by: actor.userId, decided_at: new Date(), decision_reason: note }, trx);
    });
    await audit(actor, 'request', 'approve', id, { employee_id: request.employee_id, days: request.days, leave_type: request.leave_type_name });
    leaveChanged();
    return this.get(actor.access, id);
  },

  /** Reject with a reason: a waiting request (nothing was taken), or approved leave that has not started (its days go back to the balance). */
  async reject(actor: Actor, id: number, reason: string) {
    const request = await findInScope(actor.access, id, keys.approve);
    await accessService.assertMayActOn(actor.access, [request.employee_id], 'decide the leave of');
    if (request.status === 'approved' && request.start_date <= companyToday()) throw AppError.conflict('This leave has already started, so it can no longer be rejected. HR can cancel it instead.');
    await repo.transaction(async (trx) => {
      const status = await repo.lockStatus(id, trx);
      if (status !== 'requested' && status !== 'approved') throw AppError.conflict(alreadyClosed(status, request.employee_name));
      if (status !== request.status) throw AppError.conflict('This request was just changed. Reload the list to see its current status.');
      if (status === 'approved') await repo.refund(request, actor.userId, trx);
      await repo.update(id, { status: 'rejected', decided_by: actor.userId, decided_at: new Date(), decision_reason: reason }, trx);
    });
    await audit(actor, 'request', 'reject', id, { employee_id: request.employee_id, leave_type: request.leave_type_name, was: request.status });
    leaveChanged();
    return this.get(actor.access, id);
  },

  /** HR cancels approved leave that has already started (before it starts the approver rejects it): its days go back to the balance. */
  async cancel(actor: Actor, id: number, reason: string | null) {
    const request = await findInScope(actor.access, id, keys.edit);
    await accessService.assertMayActOn(actor.access, [request.employee_id], 'cancel the leave of');
    if (request.status === 'approved' && request.start_date > companyToday()) throw AppError.conflict('This leave has not started yet, so reject it instead (Reject asks for a reason): its days go back to the balance.');
    await repo.transaction(async (trx) => {
      if ((await repo.lockStatus(id, trx)) !== 'approved') throw AppError.conflict('Only approved leave can be cancelled here. Reject a waiting request instead.');
      await repo.refund(request, actor.userId, trx);
      await repo.update(id, { status: 'cancelled', decided_by: actor.userId, decided_at: new Date(), decision_reason: reason }, trx);
    });
    await audit(actor, 'request', 'cancel', id, { employee_id: request.employee_id, days: request.days, leave_type: request.leave_type_name });
    leaveChanged();
    return this.get(actor.access, id);
  },

  /** Decide many: each one on its own, so one that cannot be approved (for example not enough balance) does not stop the rest. */
  async bulk(actor: Actor, ids: number[], decision: 'approve' | 'reject', reason: string | null) {
    if (decision === 'reject' && !reason) throw AppError.unprocessable('Reason is required', { reason: 'Reason is required' });
    const skipped: { id: number; reason: string }[] = [];
    let done = 0;
    for (const id of ids) {
      try {
        if (decision === 'approve') await this.approve(actor, id, reason);
        else await this.reject(actor, id, reason as string);
        done += 1;
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        skipped.push({ id, reason: error.message });
      }
    }
    return { done, skipped };
  },
};
