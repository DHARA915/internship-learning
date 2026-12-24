import type { Knex } from 'knex';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { toCsv } from '../../utils/csv.js';
import { formatDay, today } from '../../utils/date.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { workTypeRequestRepository as repo, type WorkTypeConflict } from '../../repositories/employee/employee.workTypeRequest.repository.js';
import { workTypeRequestSchema, type WorkTypeRequestQuery } from '../../validators/employee/employee.workTypeRequest.validator.js';
import { rotationAssignRepository as rotationRepo } from '../../repositories/employee/employee.rotationAssign.repository.js';
import { rotationBlockMessage, rotationOverlaps } from './employee.rotationAssign.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { WorkTypeRequest } from '../../types/employee/employee.workTypeRequest.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number | null; access: ResolvedAccess; ip?: string | null };
type Raw = NonNullable<Awaited<ReturnType<typeof repo.raw>>>;

const workTypeRequestPermissions = PERMISSION_KEYS.workTypeRequest;
const NOT_FOUND = 'Work type request not found';
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

/** "Hannah Kim already has an approved change to Work From Home for 9 Dec 2026 – 13 Dec 2026. …" */
function conflictMessage(name: string, workTypeConflict: WorkTypeConflict) {
  const when = workTypeConflict.is_permanent ? `from ${formatDay(workTypeConflict.requested_date)} (permanent)`
    : workTypeConflict.requested_till && workTypeConflict.requested_till !== workTypeConflict.requested_date ? `for ${formatDay(workTypeConflict.requested_date)} – ${formatDay(workTypeConflict.requested_till)}` : `on ${formatDay(workTypeConflict.requested_date)}`;
  return `${name} already has an approved change to ${workTypeConflict.work_type_name ?? 'another work type'} ${when}. `
    + 'Choose other dates, or ask the manager to reject that request first.';
}

const audit = (actor: Actor, what: string, id: number | null, details: Record<string, unknown> = {}) =>
  auditService.record({ actorId: actor.userId, action: `employee.work_type_request.${what}`, targetType: 'work_type_request', targetId: id, ip: actor.ip ?? null, details });

/** Ids of `employeeIds` within the permission's scope (empty when not granted). */
async function reach(access: ResolvedAccess, key: string, employeeIds: number[]) {
  const scope = accessService.scopeOf(access, key);
  return scope ? repo.inScope(employeeIds, { scope, employeeId: access.employeeId }) : new Set<number>();
}

/**
 * Adds what the viewer may do with each row. Approve / reject need the approve scope to reach the employee (a
 * reporting manager: their direct reports) and never apply to the viewer's own request (Super Admin excepted).
 */
async function withCan(access: ResolvedAccess, rows: WorkTypeRequest[]) {
  const ids = rows.map((row) => row.employee.id);
  await accessService.preloadRanks(ids);
  const [approve, edit, del] = await Promise.all([reach(access, workTypeRequestPermissions.approve, ids), reach(access, workTypeRequestPermissions.edit, ids), reach(access, workTypeRequestPermissions.delete, ids)]);
  const currentEmployeeId = access.all ? null : access.employeeId;
  const delScope = accessService.scopeOf(access, workTypeRequestPermissions.delete);
  return rows.map((row) => {
    // HR decides only for people below them on the HR ladder (access.service.ts).
    const decider = approve.has(row.employee.id) && row.employee.id !== currentEmployeeId && accessService.mayActOn(access, row.employee.id);
    const pending = row.status === 'requested';
    return {
      ...row,
      can: {
        // An archived employee's request can't be approved; it can still be rejected.
        approve: decider && pending && row.employee.is_active,
        // Also after approval: an applied work type is put back.
        reject: decider && row.status !== 'canceled',
        // Only the employee edits their own request (an approver decides it, never rewrites it).
        edit: pending && row.employee.is_active && edit.has(row.employee.id) && access.employeeId === row.employee.id,
        // Your own request is withdrawn only while it waits (a decided one is final, whatever your role); HR deletes the requests of people below them on the ladder.
        delete: row.status !== 'approved' && del.has(row.employee.id) && (row.employee.id === currentEmployeeId ? pending : accessService.mayActOn(access, row.employee.id) && (pending || delScope !== 'own')),
        // Rejected (or declined / expired) requests are closed: their comments can be read, not added to.
        comment: row.status !== 'canceled',
      },
    };
  });
}

/** Validates the form: employee, work type, dates and overlap. Returns the row to store. */
async function parse(actor: Actor, body: unknown, key: string, alsoReach: number[] = [], exceptId?: number) {
  const input = workTypeRequestSchema.parse(body);
  await accessService.requireReach(actor.access, key, [...alsoReach, input.employee_id]);
  const errors: Record<string, string> = {};
  // Requests come from the employee: nobody (an admin, HR or a manager included) raises one on someone else's behalf.
  const notSelf = actor.access.employeeId !== input.employee_id;
  const emp = await repo.employee(input.employee_id);
  if (!emp?.is_active) errors.employee_id = 'This employee is no longer active';
  else {
    // A rotation moves the employee's work type by itself, so a request would fight it.
    const rotation = await rotationRepo.activeFor('work_type', emp.id);
    if (rotation && rotationOverlaps(rotation, (input.is_permanent ? null : (input.requested_till ?? null)))) errors.employee_id = rotationBlockMessage('work_type', emp.name, rotation);
  }
  if (!(await repo.workTypeExists(input.work_type_id))) errors.work_type_id = 'This work type no longer exists';
  else if (emp && emp.work_type_id === input.work_type_id) errors.work_type_id = 'The employee already has this work type';
  if (!actor.access.all && input.requested_date < today()) errors.requested_date = "The requested date can't be in the past";
  const till = input.is_permanent ? null : (input.requested_till ?? null);
  if (!input.is_permanent && !till) errors.requested_till = 'Requested till is required for a temporary request';
  if (till && till < input.requested_date) errors.requested_till = 'Requested till must be on or after the requested date';
  // An employee's work type may change only once on any day.
  if (!Object.keys(errors).length) {
    const workTypeConflict = await repo.conflict(input.employee_id, input.requested_date, till, exceptId);
    if (workTypeConflict) errors.requested_date = conflictMessage(emp!.name, workTypeConflict);
  }
  if (notSelf) errors.employee_id = 'Only the employee can make this request for themselves';
  if (Object.keys(errors).length) throw invalid(errors);
  return {
    input,
    row: {
      employee_id: input.employee_id, work_type_id: input.work_type_id, previous_work_type_id: emp!.work_type_id,
      requested_date: input.requested_date, requested_till: till, is_permanent: input.is_permanent, description: input.description,
    },
  };
}

/** Moves the employee to the requested work type, remembering the one they actually have now. */
async function apply(row: Raw, trx: Knex) {
  const now = (await repo.currentWorkType(row.employee_id, trx)) ?? row.previous_work_type_id;
  await repo.setWorkType(row.employee_id, row.work_type_id, trx);
  await repo.update(row.id, { applied: true, previous_work_type_id: now }, trx);
}

/** Puts the previous work type back, but only if nobody changed it since. */
async function revert(row: Raw, trx: Knex) {
  if ((await repo.currentWorkType(row.employee_id, trx)) === row.work_type_id) await repo.setWorkType(row.employee_id, row.previous_work_type_id, trx);
  await repo.update(row.id, { reverted: true }, trx);
}

/** Employee → Requests → Work Type Requests. */
export const workTypeRequestService = {
  /** Lists work type requests within the viewer's scope, with per-row `can` flags. */
  async list(access: ResolvedAccess, queryBuilder: WorkTypeRequestQuery) {
    return withCan(access, await repo.list(queryBuilder, accessService.require(access, workTypeRequestPermissions.view)));
  },

  /** Fetches one work type request by id, 404 if it doesn't exist or is outside the viewer's scope. */
  async get(access: ResolvedAccess, id: number) {
    const row = await repo.findById(id, accessService.require(access, workTypeRequestPermissions.view));
    if (!row) throw AppError.notFound(NOT_FOUND);
    return (await withCan(access, [row]))[0]!;
  },

  /** Form data: employees in the create / edit scope and the work types. */
  /** The signed-in employee's current/upcoming work type, for the Requests page badge. */
  async myWorkType(access: ResolvedAccess) {
    return access.employeeId ? repo.myWorkType(access.employeeId, today()) : { work_type_name: null, till: null, back_to: null };
  },

  /** Form data for the Work Type Request dialog: the signed-in employee and available work types. */
  async options(access: ResolvedAccess) {
    accessService.require(access, accessService.can(access, workTypeRequestPermissions.create) ? workTypeRequestPermissions.create : workTypeRequestPermissions.edit);
    // Requests are only made for oneself, so the form lists just the signed-in employee.
    return repo.options({ scope: 'own', employeeId: access.employeeId });
  },

  /** Creates a work type request for the employee, refusing a second change on the same day. */
  async create(actor: Actor, body: unknown) {
    const { input, row } = await parse(actor, body, workTypeRequestPermissions.create);
    const id = await repo.create({ ...row, created_by: actor.userId, updated_by: actor.userId });
    await audit(actor, 'created', id, { employee_id: input.employee_id, work_type_id: input.work_type_id });
    return this.get(actor.access, id);
  },

  /** Edits a still-pending request owned by the employee. */
  async update(actor: Actor, id: number, body: unknown) {
    const before = await this.get(actor.access, id);
    if (!before.can.edit) throw AppError.forbidden('Only a pending request you can edit may be changed');
    const { input, row } = await parse(actor, body, workTypeRequestPermissions.edit, [before.employee.id], id);
    await repo.update(id, { ...row, updated_by: actor.userId });
    await audit(actor, 'updated', id, { employee_id: input.employee_id, work_type_id: input.work_type_id });
    return this.get(actor.access, id);
  },

  /** Approves a request: refuses it if a rotation or another approved change now conflicts, then applies the work type. */
  async approve(actor: Actor, id: number) {
    const row = await this.get(actor.access, id);
    if (!row.can.approve) {
      throw AppError.forbidden(row.status === 'requested' && !row.employee.is_active ? 'This employee is no longer active' : "You can't approve this request");
    }
    // A rotation assigned after the request was made would be overridden by it.
    const rotation = await rotationRepo.activeFor('work_type', row.employee.id);
    if (rotation && rotationOverlaps(rotation, row.requested_till)) throw AppError.conflict(rotationBlockMessage('work_type', row.employee.name, rotation));
    // Several pending requests may cover the same days; only one of them can be approved.
    const workTypeConflict = await repo.conflict(row.employee.id, row.requested_date, row.requested_till, id);
    if (workTypeConflict) throw AppError.conflict(conflictMessage(row.employee.name, workTypeConflict));
    await repo.transaction(async (trx) => {
      await repo.update(id, { status: 'approved', decided_by: actor.userId, decided_at: trx.fn.now(), updated_by: actor.userId }, trx);
      if (row.requested_date <= today()) await apply((await repo.raw(id, trx))!, trx);
    });
    await audit(actor, 'approved', id);
    return this.get(actor.access, id);
  },

  /** Reject (manager / HR); after approval an applied work type is put back. */
  async reject(actor: Actor, id: number) {
    const row = await this.get(actor.access, id);
    if (!row.can.reject) throw AppError.forbidden("You can't reject this request");
    await repo.transaction(async (trx) => {
      const raw = (await repo.raw(id, trx))!;
      if (raw.applied && !raw.reverted) await revert(raw, trx);
      await repo.update(id, { status: 'canceled', decided_by: actor.userId, decided_at: trx.fn.now(), updated_by: actor.userId }, trx);
    });
    await audit(actor, 'rejected', id, { was: row.status });
    return this.get(actor.access, id);
  },

  /** Approve / Reject Requests (Actions menu): each allowed row is done, others are skipped. */
  async bulk(actor: Actor, action: 'approve' | 'reject', ids: number[]) {
    let done = 0;
    for (const id of ids) {
      try {
        await this[action](actor, id);
        done += 1;
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
      }
    }
    return { done, skipped: ids.length - done };
  },

  /** Deletes requests; an approved request can't be deleted (reject it first). */
  async remove(actor: Actor, ids: number[]) {
    for (const id of ids) {
      const row = await this.get(actor.access, id);
      if (!row.can.delete) throw AppError.forbidden(row.status === 'approved' ? "An approved request can't be deleted" : "You can't delete this request");
    }
    await repo.remove(ids);
    await audit(actor, 'deleted', null, { ids });
    return { deleted: ids.length };
  },

  /** What deleting these requests would take with them, for the delete-confirmation dialog: their comment threads. */
  async usage(access: ResolvedAccess, ids: number[]): Promise<DeleteUsage> {
    const rows = [];
    for (const id of ids) {
      const row = await this.get(access, id);
      if (!row.can.delete) throw AppError.forbidden(row.status === 'approved' ? "An approved request can't be deleted" : "You can't delete this request");
      rows.push(row);
    }
    const comments = (await Promise.all(rows.map((row) => repo.comments(row.id, 0)))).flat();
    return {
      record_label: rows.length === 1 ? `${rows[0]!.employee.name}'s work type request` : `${rows.length} work type requests`,
      blocked: [],
      related: [{ key: 'comments', label: 'Comments', count: comments.length, items: comments.map((comment) => ({ label: comment.comment, sublabel: comment.user_name ?? undefined })) }],
    };
  },

  /** Lists comments on a request. */
  async comments(actor: Actor, id: number) {
    await this.get(actor.access, id);
    return repo.comments(id, actor.userId ?? 0);
  },

  /** Adds a comment to a request that isn't closed (rejected/canceled). */
  async addComment(actor: Actor, id: number, comment: string) {
    const row = await this.get(actor.access, id);
    if (!row.can.comment) throw AppError.forbidden('This request is closed (rejected): its comments can be viewed but not added to');
    await repo.addComment(id, actor.userId!, comment);
    return repo.comments(id, actor.userId ?? 0);
  },

  /** CSV export of the current list within the viewer's scope. */
  async exportCsv(access: ResolvedAccess, queryBuilder: WorkTypeRequestQuery) {
    accessService.require(access, workTypeRequestPermissions.export);
    const rows = await repo.list(queryBuilder, accessService.require(access, workTypeRequestPermissions.view));
    return toCsv<WorkTypeRequest>([
      ['Employee', (workTypeRequest) => workTypeRequest.employee.name], ['Badge ID', (workTypeRequest) => workTypeRequest.employee.badge_id],
      ['Requested Work Type', (workTypeRequest) => workTypeRequest.work_type_name], ['Previous/Current Work Type', (workTypeRequest) => workTypeRequest.previous_work_type_name],
      ['Requested Date', (workTypeRequest) => workTypeRequest.requested_date], ['Requested Till', (workTypeRequest) => (workTypeRequest.is_permanent ? 'Permanent' : workTypeRequest.requested_till)],
      ['Status', (workTypeRequest) => (workTypeRequest.expired ? 'expired' : workTypeRequest.status)], ['Description', (workTypeRequest) => workTypeRequest.description],
    ], rows);
  },

  /** Hourly job: expires undecided requests, reverts finished temporary ones, then applies those that reached their date. */
  async runDue(date = today()) {
    const system: Actor = { userId: null, access: { employeeId: null, all: true, roles: [], grants: {}, fields: { personal: 'hidden', sensitive: 'hidden' } } };
    const expired = await repo.expire(date);
    for (const id of expired) await audit(system, 'expired', id);
    const { apply: toApply, revert: toRevert } = await repo.due(date);
    // Finished changes go back first, so a change starting the next day starts from the employee's own work type.
    for (const id of toRevert) {
      await repo.transaction(async (trx) => revert((await repo.raw(id, trx))!, trx));
      await audit(system, 'reverted', id);
    }
    for (const id of toApply) {
      await repo.transaction(async (trx) => apply((await repo.raw(id, trx))!, trx));
      await audit(system, 'applied', id);
    }
    return { expired: expired.length, applied: toApply.length, reverted: toRevert.length };
  },
};
