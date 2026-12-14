import type { Knex } from 'knex';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { formatDuration } from '../../utils/attendanceEngine.js';
import { dayOf, partsOf } from '../../utils/companyTime.js';
import { db } from '../../config/database.js';
import { accessService } from '../access/access.service.js';
import { attendanceDayRepository as dayRepo } from '../../repositories/attendance/attendance.day.repository.js';
import { attendanceRequestRepository as repo, type RequestRow } from '../../repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AttendanceRequest, BulkResult, RequestList } from '../../types/attendance/attendance.types.js';
import type { RequestBody, RequestQuery } from '../../validators/attendance/attendance.request.validator.js';
import { assertSessionFits, instantsOf, planDayCorrection, writeSession, writeSessions } from './attendance.correction.js';
import { shiftSnapshotOn } from './attendance.clock.service.js';
import { toRequest } from './attendance.request.mapper.js';

const keys = PERMISSION_KEYS;
const POSTGRES_UNIQUE_VIOLATION = '23505';
const NOT_FOUND = 'Attendance request not found';

export interface Actor { userId: number; access: ResolvedAccess }

const alreadyOpen = (kind: string) => AppError.conflict(kind === 'overtime'
  ? 'You already have a pending overtime request for that day. Edit or delete it first.'
  : 'You already have a request waiting for that day (a time correction or a confirmation). Edit or delete it first.');

/** Checks a request against the employee's real day before it is saved or approved (nothing is written). */
async function checkAgainstDay(employeeId: number, body: RequestBody, excludeRequestId: number | null, now: Date, executor: Knex | Knex.Transaction) {
  const today = dayOf(now);
  if (body.attendance_date > today) throw AppError.unprocessable('The date cannot be in the future', { attendance_date: 'The date cannot be in the future' });
  const day = await repo.dayOf(employeeId, body.attendance_date, executor);
  if (body.kind === 'confirmation') {
    if (!day) throw AppError.unprocessable('There is no attendance on that day', { attendance_date: 'There is no attendance on that day' });
    if (day.clock_status === 'working') throw AppError.conflict('You are still checked in on that day. Check out first, then ask for confirmation.');
    if (day.is_validated) throw AppError.conflict('That day is already confirmed.');
    return day;
  }
  if (body.kind === 'attendance') {
    // A confirmed day is final: the time change is for a Pending day (or a day with no attendance yet).
    if (day?.is_validated) throw AppError.conflict('That day is already confirmed, so its times cannot be changed.');
    if (body.activity_id) {
      // An older request that points at one session.
      const session = await dayRepo.sessionById(body.activity_id, executor);
      if (!session || session.employee_id !== employeeId || !day || session.attendance_id !== day.id) throw AppError.unprocessable('Choose a check-in of that day', { activity_id: 'Choose a check-in of that day' });
      if (!session.check_out_at) throw AppError.conflict('That session is still running. Check out first.');
      await assertSessionFits(employeeId, body.attendance_date, instantsOf(body), body.activity_id, now, executor);
    } else {
      await planDayCorrection(employeeId, body.attendance_date, instantsOf(body), now, executor);
    }
    return day;
  }
  if (!day || day.clock_status === 'working') throw AppError.unprocessable('There is no completed attendance on that day', { attendance_date: 'There is no completed attendance on that day' });
  if (day.ot_status === 'approved' && !excludeRequestId) throw AppError.conflict('Overtime for that day is already approved');
  if (day.overtime_minutes <= 0) throw AppError.unprocessable('There is no overtime on that day (hours beyond the shift minimum)', { overtime_minutes: 'There is no overtime on that day' });
  if (body.overtime_minutes > day.overtime_minutes) {
    throw AppError.unprocessable(`Only ${formatDuration(day.overtime_minutes)} of overtime is available on that day`, { overtime_minutes: `At most ${formatDuration(day.overtime_minutes)}` });
  }
  return day;
}

const columnsOf = (body: RequestBody) => body.kind === 'attendance'
  ? { kind: 'attendance', activity_id: body.activity_id ?? null, ...(({ checkIn, checkOut }) => ({ requested_in: checkIn, requested_out: checkOut }))(instantsOf(body)), overtime_minutes: 0 }
  : body.kind === 'confirmation'
    ? { kind: 'confirmation', activity_id: null, requested_in: null, requested_out: null, overtime_minutes: 0 }
    : { kind: 'overtime', activity_id: null, requested_in: null, requested_out: null, overtime_minutes: body.overtime_minutes };

async function mustFind(id: number): Promise<RequestRow> {
  const row = await repo.byId(id);
  if (!row) throw AppError.notFound(NOT_FOUND);
  return row;
}

/** Attendance → Attendance Requests: time corrections, day confirmations and overtime. The employee raises their own; someone above decides. */
export const attendanceRequestService = {
  /** `own` = My Requests, `team` = Requests to decide (the people my scope reaches, not me). */
  async list(access: ResolvedAccess, query: RequestQuery): Promise<RequestList> {
    const ctx = accessService.require(access, keys.attendanceRequest.view);
    const { rows, total, counts } = await repo.list(query, ctx);
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toRequest(row, access)), total, page: query.page, per_page: query.per_page, counts };
  },

  /** The shift the employee works on a date (name and hours), so the request form can show it. Nothing about other people. */
  async shiftOn(access: ResolvedAccess, date: string) {
    accessService.require(access, keys.attendanceRequest.create);
    const employeeId = access.employeeId;
    if (!employeeId) return { shift: null };
    const snapshot = await shiftSnapshotOn(employeeId, date, db);
    if (!snapshot.shift_id) return { shift: null };
    return { shift: { id: snapshot.shift_id, name: (await repo.shiftName(snapshot.shift_id)) ?? '', start_time: snapshot.shift_start ? partsOf(snapshot.shift_start).time.slice(0, 5) : null, end_time: snapshot.shift_end ? partsOf(snapshot.shift_end).time.slice(0, 5) : null } };
  },

  /** One request's detail: the employee's own, or one within the viewer's scope. */
  async get(access: ResolvedAccess, id: number): Promise<AttendanceRequest> {
    const row = await mustFind(id);
    if (access.employeeId !== row.employee_id) await accessService.requireReach(access, keys.attendanceRequest.view, [row.employee_id]);
    else accessService.require(access, keys.attendanceRequest.view);
    await accessService.preloadRanks([row.employee_id]);
    return toRequest(row, access);
  },

  /** Raises a request for the signed-in employee after checking it against the day's real state; only one waiting correction/confirmation per day. */
  async create(actor: Actor, body: RequestBody, now = new Date()): Promise<AttendanceRequest> {
    accessService.require(actor.access, keys.attendanceRequest.create);
    const employeeId = actor.access.employeeId;
    if (!employeeId) throw AppError.forbidden('Your account has no employee profile, so there is nothing to request for');
    const id = await dayRepo.transaction(async (trx) => {
      // One waiting time-correction / confirmation per day: say so first, before judging the details of this one.
      if (body.kind !== 'overtime' && await repo.hasOpenDayRequest(employeeId, body.attendance_date, null, trx)) throw alreadyOpen(body.kind);
      await checkAgainstDay(employeeId, body, null, now, trx);
      try {
        const created = await repo.insert({ employee_id: employeeId, attendance_date: body.attendance_date, description: body.description, status: 'requested', ...columnsOf(body) }, trx);
        if (body.kind === 'overtime') await dayRepo.patchDay((await repo.dayOf(employeeId, body.attendance_date, trx))!.id, { ot_status: 'pending' }, trx);
        return created;
      } catch (error) {
        if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) throw alreadyOpen(body.kind);
        throw error;
      }
    });
    return toRequest(await mustFind(id), actor.access);
  },

  /** Only the employee's own request, only while it is waiting; the kind cannot change. */
  async update(actor: Actor, id: number, body: RequestBody, now = new Date()): Promise<AttendanceRequest> {
    accessService.require(actor.access, keys.attendanceRequest.edit);
    const row = await mustFind(id);
    if (actor.access.employeeId !== row.employee_id) throw AppError.forbidden('You can only change your own requests');
    if (row.status === 'approved') throw AppError.conflict('An approved request cannot be changed');
    if (body.kind !== row.kind) throw AppError.unprocessable('The type of a request cannot be changed. Delete it and create a new one.');
    await dayRepo.transaction(async (trx) => {
      if (body.kind !== 'overtime' && await repo.hasOpenDayRequest(row.employee_id, body.attendance_date, id, trx)) throw alreadyOpen(body.kind);
      await checkAgainstDay(row.employee_id, body, id, now, trx);
      try {
        // A rejected request that is corrected goes back to waiting for a decision.
        await repo.update(id, { attendance_date: body.attendance_date, description: body.description, ...columnsOf(body), status: 'requested', decided_by: null, decided_at: null, decision_reason: null }, trx);
      } catch (error) {
        if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) throw alreadyOpen(body.kind);
        throw error;
      }
      if (body.kind === 'overtime') {
        // The request moved to another day: the old day has nothing pending any more, the new one has.
        if (row.attendance_date !== body.attendance_date) await this.releaseOvertime(row.employee_id, row.attendance_date, trx);
        const day = await repo.dayOf(row.employee_id, body.attendance_date, trx);
        if (day) await dayRepo.patchDay(day.id, { ot_status: 'pending' }, trx);
      }
    });
    return toRequest(await mustFind(id), actor.access);
  },

  /** A pending overtime request that goes away (deleted, moved) leaves its day without "pending". */
  async releaseOvertime(employeeId: number, date: string, trx: Knex.Transaction) {
    const day = await repo.dayOf(employeeId, date, trx);
    if (day && (day.ot_status === 'pending' || day.ot_status === 'rejected') && !(await repo.openOvertimeCount(employeeId, date, trx))) await dayRepo.patchDay(day.id, { ot_status: 'none' }, trx);
  },

  /** The employee deletes their waiting request; HR with delete rights may remove anyone's that is not approved. */
  async remove(access: ResolvedAccess, id: number): Promise<void> {
    const row = await mustFind(id);
    const own = access.employeeId === row.employee_id;
    if (own) accessService.require(access, keys.attendanceRequest.delete);
    else { await accessService.requireReach(access, keys.attendanceRequest.delete, [row.employee_id]); await accessService.assertMayActOn(access, [row.employee_id], 'delete the request of'); }
    if (row.status === 'approved') throw AppError.conflict('An approved request cannot be deleted');
    await dayRepo.transaction(async (trx) => {
      await repo.remove(id, trx);
      if (row.kind === 'overtime') await this.releaseOvertime(row.employee_id, row.attendance_date, trx);
    });
  },

  /** Approves a request and applies its effect: writes the corrected session, confirms the day, or approves the overtime, inside one transaction. */
  async approve(actor: Actor, id: number, reason: string | undefined, now = new Date()): Promise<AttendanceRequest> {
    await this.decidable(actor, id);
    await dayRepo.transaction(async (trx) => {
      const fresh = await repo.byId(id, trx);
      if (!fresh || fresh.status !== 'requested') throw AppError.conflict('This request has already been decided');
      if (fresh.kind === 'attendance') {
        const wanted = { checkIn: fresh.requested_in!, checkOut: fresh.requested_out! };
        // The day moved on since the request was made (a new check-in overlaps): the approver has to see why.
        const cannot = (error: unknown) => { throw error instanceof AppError ? AppError.conflict(`Cannot approve: ${error.message}`) : error; };
        if (fresh.activity_id) {
          await assertSessionFits(fresh.employee_id, fresh.attendance_date, wanted, fresh.activity_id, now, trx).catch(cannot);
          await writeSession(trx, { employeeId: fresh.employee_id, date: fresh.attendance_date, sessionId: fresh.activity_id, ...wanted, source: 'request', now, confirmedBy: actor.userId });
        } else {
          const steps = await planDayCorrection(fresh.employee_id, fresh.attendance_date, wanted, now, trx).catch(cannot);
          // Approving the correction also confirms the day: the approver has looked at it.
          await writeSessions(trx, { employeeId: fresh.employee_id, date: fresh.attendance_date, steps, source: 'request', now, confirmedBy: actor.userId });
        }
      } else if (fresh.kind === 'confirmation') {
        const day = await repo.dayOf(fresh.employee_id, fresh.attendance_date, trx);
        if (!day || day.clock_status === 'working') throw AppError.conflict('Cannot approve: the day has no completed attendance');
        if (!day.is_validated) await dayRepo.setValidated([day.id], true, actor.userId, trx);
      } else {
        const day = await repo.dayOf(fresh.employee_id, fresh.attendance_date, trx);
        if (!day || day.clock_status === 'working') throw AppError.conflict('Cannot approve: the day has no completed attendance');
        if (fresh.overtime_minutes > day.overtime_minutes) throw AppError.conflict(`Cannot approve: only ${formatDuration(day.overtime_minutes)} of overtime is left on that day`);
        await dayRepo.patchDay(day.id, { approved_overtime_minutes: fresh.overtime_minutes, ot_status: 'approved' }, trx);
      }
      await repo.update(id, { status: 'approved', decided_by: actor.userId, decided_at: now, decision_reason: reason ?? null }, trx);
    });
    return toRequest(await mustFind(id), actor.access);
  },

  /** Rejects a request with a reason; a rejected overtime request clears the day's pending overtime flag. */
  async reject(actor: Actor, id: number, reason: string, now = new Date()): Promise<AttendanceRequest> {
    await this.decidable(actor, id);
    await dayRepo.transaction(async (trx) => {
      const fresh = await repo.byId(id, trx);
      if (!fresh || fresh.status !== 'requested') throw AppError.conflict('This request has already been decided');
      await repo.update(id, { status: 'rejected', decided_by: actor.userId, decided_at: now, decision_reason: reason }, trx);
      if (fresh.kind === 'overtime') {
        const day = await repo.dayOf(fresh.employee_id, fresh.attendance_date, trx);
        if (day && day.ot_status === 'pending') await dayRepo.patchDay(day.id, { ot_status: 'rejected' }, trx);
      }
    });
    return toRequest(await mustFind(id), actor.access);
  },

  /** Loads a request and checks the actor may decide it (permission, scope, not their own, overtime approval). */
  async decidable(actor: Actor, id: number): Promise<RequestRow> {
    accessService.require(actor.access, keys.attendanceRequest.approve);
    const row = await mustFind(id);
    await accessService.requireReach(actor.access, keys.attendanceRequest.approve, [row.employee_id]);
    await accessService.assertMayActOn(actor.access, [row.employee_id], 'decide the request of');
    if (row.kind === 'overtime') accessService.require(actor.access, keys.attendance.approveOvertime);
    // Approving a confirmation confirms the day, which is the validate permission's job, with its own scope.
    if (row.kind === 'confirmation') await accessService.requireReach(actor.access, keys.attendance.validate, [row.employee_id]);
    if (row.status !== 'requested') throw AppError.conflict('This request has already been decided');
    return row;
  },

  /** Approves / rejects many at once; the ones that cannot be decided are listed with the reason, the rest go through. */
  async bulk(actor: Actor, ids: number[], decision: 'approve' | 'reject', reason: string | undefined, now = new Date()): Promise<BulkResult> {
    accessService.require(actor.access, keys.attendanceRequest.approve);
    if (decision === 'reject' && !reason) throw AppError.unprocessable('Enter the reason for rejecting', { reason: 'Enter the reason for rejecting' });
    const result: BulkResult = { done: 0, skipped: [] };
    for (const id of [...new Set(ids)]) {
      try {
        if (decision === 'approve') await this.approve(actor, id, reason, now);
        else await this.reject(actor, id, reason!, now);
        result.done += 1;
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        result.skipped.push({ id, reason: error.message });
      }
    }
    return result;
  },
};
