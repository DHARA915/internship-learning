import type { Knex } from 'knex';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { toCsv } from '../../utils/csv.js';
import { formatDay, today } from '../../utils/date.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { shiftRequestRepository as repo, type ShiftConflict } from '../../repositories/employee/employee.shiftRequest.repository.js';
import { shiftRequestSchema, type ShiftRequestQuery } from '../../validators/employee/employee.shiftRequest.validator.js';
import { rotationAssignRepository as rotationRepo } from '../../repositories/employee/employee.rotationAssign.repository.js';
import { rotationBlockMessage, rotationOverlaps } from './employee.rotationAssign.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ShiftRequest } from '../../types/employee/employee.shiftRequest.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number | null; access: ResolvedAccess; ip?: string | null };
type Raw = NonNullable<Awaited<ReturnType<typeof repo.raw>>>;

const day = formatDay;
/** "Priya Raman already has an approved change to Night Shift for 9 Dec 2026 – 13 Dec 2026 (a shift swap). …" */
function conflictMessage(name: string, shiftConflict: ShiftConflict) {
  const when = shiftConflict.is_permanent ? `from ${day(shiftConflict.requested_date)} (permanent)`
    : shiftConflict.requested_till && shiftConflict.requested_till !== shiftConflict.requested_date ? `for ${day(shiftConflict.requested_date)} – ${day(shiftConflict.requested_till)}` : `on ${day(shiftConflict.requested_date)}`;
  return `${name} already has an approved change to ${shiftConflict.shift_name ?? 'another shift'} ${when}${shiftConflict.own ? '' : ' (a shift swap)'}. `
    + 'Choose other dates, or ask the manager to reject that request first.';
}

const shiftRequestPermissions = PERMISSION_KEYS.shiftRequest;
const NOT_FOUND = 'Shift request not found';
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

const audit = (actor: Actor, what: string, id: number | null, details: Record<string, unknown> = {}) =>
  auditService.record({ actorId: actor.userId, action: `employee.shift_request.${what}`, targetType: 'shift_request', targetId: id, ip: actor.ip ?? null, details });

export { today };

/** Ids of `employeeIds` within the permission's scope (empty when not granted). */
async function reach(access: ResolvedAccess, key: string, employeeIds: number[]) {
  const scope = accessService.scopeOf(access, key);
  return scope ? repo.inScope(employeeIds, { scope, employeeId: access.employeeId }) : new Set<number>();
}

/** Adds what the viewer may do with each row. Nobody (but Super Admin) approves or rejects their own request or swap. */
async function withCan(access: ResolvedAccess, rows: ShiftRequest[]) {
  const ids = rows.map((row) => row.employee.id);
  await accessService.preloadRanks(ids);
  const [approve, edit, del] = await Promise.all([reach(access, shiftRequestPermissions.approve, ids), reach(access, shiftRequestPermissions.edit, ids), reach(access, shiftRequestPermissions.delete, ids)]);
  const currentEmployeeId = access.all ? null : access.employeeId;
  const delScope = accessService.scopeOf(access, shiftRequestPermissions.delete);
  // Below "all" scope, a swap is decided only after the partner has answered.
  const waitsForPartner = (shiftRequest: ShiftRequest) => !!shiftRequest.reallocate && shiftRequest.partner_response === 'pending' && accessService.scopeOf(access, shiftRequestPermissions.approve) !== 'all';
  return rows.map((row) => {
    const own = currentEmployeeId !== null && (row.employee.id === currentEmployeeId || row.reallocate?.id === currentEmployeeId);
    // HR decides only for people below them on the HR ladder (access.service.ts).
    const decider = approve.has(row.employee.id) && !own && accessService.mayActOn(access, row.employee.id);
    const pending = row.status === 'requested';
    // An archived employee (or swap partner) can't have a request approved; it can still be rejected.
    const active = row.employee.is_active && (!row.reallocate || row.reallocate.is_active);
    return {
      ...row,
      can: {
        approve: decider && pending && active && (!row.reallocate || row.partner_response === 'available'),
        reject: decider && row.status !== 'canceled' && !waitsForPartner(row),
        // Only the employee edits their own request (an approver decides it, never rewrites it).
        edit: pending && row.employee.is_active && edit.has(row.employee.id) && access.employeeId === row.employee.id,
        // Your own request is withdrawn only while it waits (a decided one is final, whatever your role); HR deletes the requests of people below them on the ladder.
        delete: row.status !== 'approved' && del.has(row.employee.id) && (row.employee.id === currentEmployeeId ? pending : accessService.mayActOn(access, row.employee.id) && (pending || delScope !== 'own')),
        respond: pending && !!row.reallocate && row.reallocate.id === access.employeeId && row.partner_response === 'pending',
        // Rejected (or declined / expired) requests are closed: their comments can be read, not added to.
        comment: row.status !== 'canceled',
      },
    };
  });
}

/** Validates the form: dates, shift, overlap and (swap) the partner. Returns the row to store. */
async function parse(actor: Actor, body: unknown, key: string, alsoReach: number[] = [], exceptId?: number) {
  const input = shiftRequestSchema.parse(body);
  await accessService.requireReach(actor.access, key, [...alsoReach, input.employee_id]);
  const errors: Record<string, string> = {};
  // Requests come from the employee: nobody (an admin, HR or a manager included) raises one on someone else's behalf.
  const notSelf = actor.access.employeeId !== input.employee_id;
  const emp = await repo.employee(input.employee_id);
  if (!emp?.is_active) errors.employee_id = 'This employee is no longer active';
  else {
    // A rotation moves the employee's shift by itself, so a request would fight it.
    const rotation = await rotationRepo.activeFor('shift', emp.id);
    if (rotation && rotationOverlaps(rotation, (input.is_permanent ? null : (input.requested_till ?? null)))) errors.employee_id = rotationBlockMessage('shift', emp.name, rotation);
  }
  if (!(await repo.shiftExists(input.shift_id))) errors.shift_id = 'This shift no longer exists';
  else if (emp && emp.shift_id === input.shift_id) errors.shift_id = 'The employee is already on this shift';
  if (!actor.access.all && input.requested_date < today()) errors.requested_date = "The requested date can't be in the past";
  const till = input.is_permanent ? null : (input.requested_till ?? null);
  if (!input.is_permanent && !till) errors.requested_till = 'Requested till is required for a temporary request';
  if (till && till < input.requested_date) errors.requested_till = 'Requested till must be on or after the requested date';
  let partner: Awaited<ReturnType<typeof repo.employee>>;
  if (input.reallocate_to) {
    partner = await repo.employee(input.reallocate_to);
    if (input.reallocate_to === input.employee_id) errors.reallocate_to = "An employee can't swap with themselves";
    else if (!partner?.is_active) errors.reallocate_to = 'This employee is no longer active';
    else if (partner.shift_id !== input.shift_id) errors.reallocate_to = 'Choose an employee who works the requested shift';
    // Swaps stay inside one team, so the one reporting manager decides both sides.
    else if (!emp?.reporting_manager_id) errors.reallocate_to = 'This employee has no reporting manager, so they can only make a shift request';
    else if (partner.reporting_manager_id !== emp.reporting_manager_id) errors.reallocate_to = 'Choose a colleague with the same reporting manager';
    else {
      const rotation = await rotationRepo.activeFor('shift', partner.id);
      if (rotation && rotationOverlaps(rotation, (input.is_permanent ? null : (input.requested_till ?? null)))) errors.reallocate_to = rotationBlockMessage('shift', partner.name, rotation);
    }
  }
  // Nobody's shift may change twice on the same day: check the employee and (swap) the partner.
  if (!Object.keys(errors).length) {
    const mine = await repo.conflict(input.employee_id, input.requested_date, till, exceptId);
    if (mine) errors.requested_date = conflictMessage(emp!.name, mine);
    const theirs = input.reallocate_to ? await repo.conflict(input.reallocate_to, input.requested_date, till, exceptId) : undefined;
    if (theirs) errors.reallocate_to = conflictMessage(partner!.name, theirs);
  }
  if (notSelf) errors.employee_id = 'Only the employee can make this request for themselves';
  if (Object.keys(errors).length) throw invalid(errors);
  return {
    input,
    row: {
      employee_id: input.employee_id, shift_id: input.shift_id, previous_shift_id: emp!.shift_id, requested_date: input.requested_date,
      requested_till: till, is_permanent: input.is_permanent, description: input.description,
      reallocate_to: input.reallocate_to ?? null, partner_previous_shift_id: partner?.shift_id ?? null,
      partner_response: input.reallocate_to ? 'pending' : null,
    },
  };
}

/** Moves the employee (and swap partner) to the requested shifts. */
async function apply(row: Raw, trx: Knex) {
  // The shifts they actually work today (not the ones seen when the request was made), so a revert puts back exactly these.
  const mine = (await repo.currentShift(row.employee_id, trx)) ?? row.previous_shift_id;
  const theirs = row.reallocate_to ? ((await repo.currentShift(row.reallocate_to, trx)) ?? row.partner_previous_shift_id) : null;
  await repo.setShift(row.employee_id, row.shift_id, trx);
  if (row.reallocate_to) await repo.setShift(row.reallocate_to, mine, trx);
  await repo.update(row.id, { applied: true, previous_shift_id: mine, ...(row.reallocate_to ? { partner_previous_shift_id: theirs } : {}) }, trx);
}

/** Puts them back, but only where nobody changed the shift since. */
async function revert(row: Raw, trx: Knex) {
  if ((await repo.currentShift(row.employee_id, trx)) === row.shift_id) await repo.setShift(row.employee_id, row.previous_shift_id, trx);
  if (row.reallocate_to && (await repo.currentShift(row.reallocate_to, trx)) === row.previous_shift_id) {
    await repo.setShift(row.reallocate_to, row.partner_previous_shift_id, trx);
  }
  await repo.update(row.id, { reverted: true }, trx);
}

/** Employee → Requests → Shift Requests / Shift Allocations. */
export const shiftRequestService = {
  /** Lists shift requests/allocations within the viewer's scope, with per-row `can` flags. */
  async list(access: ResolvedAccess, queryBuilder: ShiftRequestQuery) {
    return withCan(access, await repo.list(queryBuilder, accessService.require(access, shiftRequestPermissions.view)));
  },

  /** Fetches one shift request by id, 404 if it doesn't exist or is outside the viewer's scope. */
  async get(access: ResolvedAccess, id: number) {
    const row = await repo.findById(id, accessService.require(access, shiftRequestPermissions.view));
    if (!row) throw AppError.notFound(NOT_FOUND);
    return (await withCan(access, [row]))[0]!;
  },

  /** Form data: employees in the create / edit scope, swap partners and shifts. */
  /** The signed-in employee's shift (Requests page badge); none for a login without an employee. */
  async myShift(access: ResolvedAccess) {
    return access.employeeId ? repo.myShift(access.employeeId, today()) : { shift_name: null, till: null, back_to: null };
  },

  /** Form data for the Shift Request dialog: the signed-in employee, swap partners and available shifts. */
  async options(access: ResolvedAccess) {
    accessService.require(access, accessService.can(access, shiftRequestPermissions.create) ? shiftRequestPermissions.create : shiftRequestPermissions.edit);
    // Requests are only made for oneself, so the form lists just the signed-in employee.
    return repo.options({ scope: 'own', employeeId: access.employeeId });
  },

  /** Creates a shift request (or swap) for the employee, rejecting a second change on the same day. */
  async create(actor: Actor, body: unknown) {
    const { input, row } = await parse(actor, body, shiftRequestPermissions.create);
    const id = await repo.create({ ...row, created_by: actor.userId, updated_by: actor.userId });
    await audit(actor, 'created', id, { employee_id: input.employee_id, shift_id: input.shift_id, reallocate_to: row.reallocate_to });
    return this.get(actor.access, id);
  },

  /** Edits a still-pending request owned by the employee; a new swap partner is asked to respond again. */
  async update(actor: Actor, id: number, body: unknown) {
    const before = await this.get(actor.access, id);
    if (!before.can.edit) throw AppError.forbidden('Only a pending request you can edit may be changed');
    const { input, row } = await parse(actor, body, shiftRequestPermissions.edit, [before.employee.id], id);
    // Same partner keeps their answer; a new partner is asked again.
    const keep = before.reallocate && before.reallocate.id === row.reallocate_to;
    await repo.update(id, { ...row, partner_response: keep ? before.partner_response : row.partner_response, updated_by: actor.userId });
    await audit(actor, 'updated', id, { employee_id: input.employee_id, shift_id: input.shift_id });
    return this.get(actor.access, id);
  },

  /** Approves a request: refuses it if a rotation or another approved change now conflicts, then applies the shift(s). */
  async approve(actor: Actor, id: number) {
    const row = await this.get(actor.access, id);
    if (!row.can.approve) {
      if (row.status === 'requested' && !row.employee.is_active) throw AppError.forbidden('This employee is no longer active');
      if (row.status === 'requested' && row.reallocate && !row.reallocate.is_active) throw AppError.forbidden('The swap partner is no longer active');
      throw AppError.forbidden(row.reallocate && row.partner_response !== 'available' ? 'The swap partner has not confirmed they are available' : "You can't approve this request");
    }
    // A rotation assigned after the request was made would be overridden by it.
    for (const who of [row.employee, row.reallocate]) {
      const rotation = who && (await rotationRepo.activeFor('shift', who.id));
      if (who && rotation && rotationOverlaps(rotation, row.requested_till)) throw AppError.conflict(rotationBlockMessage('shift', who.name, rotation));
    }
    // Several pending requests may cover the same days; only one of them can be approved.
    for (const who of [row.employee, row.reallocate]) {
      const shiftConflict = who && (await repo.conflict(who.id, row.requested_date, row.requested_till, id));
      if (who && shiftConflict) throw AppError.conflict(conflictMessage(who.name, shiftConflict));
    }
    await repo.transaction(async (trx) => {
      await repo.update(id, { status: 'approved', decided_by: actor.userId, decided_at: trx.fn.now(), updated_by: actor.userId }, trx);
      if (row.requested_date <= today()) await apply((await repo.raw(id, trx))!, trx);
    });
    await audit(actor, 'approved', id);
    return this.get(actor.access, id);
  },

  /** Reject (manager / HR, also after approval: an applied shift is put back) or cancel (the owner, while pending). */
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

  /** Swap partner: available (the request can now be approved) or not available (the request is canceled). */
  async respond(actor: Actor, id: number, available: boolean) {
    const row = await this.get(actor.access, id);
    if (!row.can.respond) throw AppError.forbidden("You can't answer this swap request");
    const rotation = available && row.reallocate ? await rotationRepo.activeFor('shift', row.reallocate.id) : undefined;
    if (rotation && rotationOverlaps(rotation, row.requested_till)) throw AppError.conflict(rotationBlockMessage('shift', 'You', rotation, 'are'));
    const shiftConflict = available && row.reallocate ? await repo.conflict(row.reallocate.id, row.requested_date, row.requested_till, id) : undefined;
    if (shiftConflict) throw AppError.conflict(conflictMessage('You', shiftConflict).replace('You already has', 'You already have'));
    await repo.update(id, available ? { partner_response: 'available' } : { partner_response: 'not_available', status: 'canceled', decided_at: new Date() });
    await audit(actor, available ? 'partner_available' : 'partner_not_available', id);
    return this.get(actor.access, id);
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
      record_label: rows.length === 1 ? `${rows[0]!.employee.name}'s shift request` : `${rows.length} shift requests`,
      blocked: [],
      related: [{ key: 'comments', label: 'Comments', count: comments.length, items: comments.map((comment) => ({ label: comment.comment, sublabel: comment.user_name ?? undefined })) }],
    };
  },

  async comments(actor: Actor, id: number) {
    await this.get(actor.access, id);
    return repo.comments(id, actor.userId ?? 0);
  },

  async addComment(actor: Actor, id: number, comment: string) {
    const row = await this.get(actor.access, id);
    if (!row.can.comment) throw AppError.forbidden('This request is closed (rejected): its comments can be viewed but not added to');
    await repo.addComment(id, actor.userId!, comment);
    return repo.comments(id, actor.userId ?? 0);
  },

  /** CSV export of the current list (requests or allocations tab) for the viewer's scope. */
  async exportCsv(access: ResolvedAccess, queryBuilder: ShiftRequestQuery) {
    accessService.require(access, shiftRequestPermissions.export);
    const rows = await repo.list(queryBuilder, accessService.require(access, shiftRequestPermissions.view));
    const swap = queryBuilder.tab === 'allocations';
    return toCsv<ShiftRequest>([
      ['Employee', (shiftRequest) => shiftRequest.employee.name], ['Badge ID', (shiftRequest) => shiftRequest.employee.badge_id],
      ...(swap ? [['Allocated Employee', (shiftRequest: ShiftRequest) => shiftRequest.reallocate?.name], ['User Availability', (shiftRequest: ShiftRequest) => shiftRequest.partner_response]] as [string, (shiftRequest: ShiftRequest) => unknown][] : []),
      ['Requested Shift', (shiftRequest) => shiftRequest.shift_name], ['Previous/Current Shift', (shiftRequest) => shiftRequest.previous_shift_name],
      ['Requested Date', (shiftRequest) => shiftRequest.requested_date], ['Requested Till', (shiftRequest) => (shiftRequest.is_permanent ? 'Permanent' : shiftRequest.requested_till)],
      ['Status', (shiftRequest) => shiftRequest.status], ['Description', (shiftRequest) => shiftRequest.description],
    ], rows);
  },

  /** Hourly job: applies approved requests that reached their date and reverts temporary ones past their till date. */
  async runDue(date = today()) {
    const system: Actor = { userId: null, access: { employeeId: null, all: true, roles: [], grants: {}, fields: { personal: 'hidden', sensitive: 'hidden' } } };
    // Pending requests nobody decided in time are closed as Expired.
    const expired = await repo.expire(date);
    for (const id of expired) await audit(system, 'expired', id);
    const { apply: toApply, revert: toRevert } = await repo.due(date);
    // Finished changes go back first, so a change starting the next day starts from the employee's own shift.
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
