import { PERMISSION_KEYS } from '../../permissions/index.js';
import { pendingReasons } from '../../utils/attendanceReasons.js';
import { AppError } from '../../utils/AppError.js';
import { partsOf, dayOf } from '../../utils/companyTime.js';
import { toCsv } from '../../utils/csv.js';
import { dayCredit, formatDuration, type DayCredit } from '../../utils/attendanceEngine.js';
import { accessService } from '../access/access.service.js';
import { attendanceDayRepository as repo, type DayRow } from '../../repositories/attendance/attendance.day.repository.js';
import { attendanceRequestRepository as requestRepo } from '../../repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AttendanceDay, AttendanceDetail, AttendanceList } from '../../types/attendance/attendance.types.js';
import type { AttendanceQuery, CreateDayInput, SessionInput } from '../../validators/attendance/attendance.day.validator.js';
import { assertSessionFits, instantsOf, writeSession } from './attendance.correction.js';
import { toRequest } from './attendance.request.mapper.js';

const CREDIT_LABEL: Record<DayCredit, string> = { full: 'Full Day', half: 'Half Day', absent: 'Absent' };
const keys = PERMISSION_KEYS;
const DAY_NOT_FOUND = 'Attendance not found';

/** Nobody validates, edits or deletes their own day, except Super Admin. */
const mayActOn = (access: ResolvedAccess, employeeId: number) => access.all || access.employeeId !== employeeId;

function toDay(row: DayRow, access: ResolvedAccess): AttendanceDay {
  const running = row.clock_status === 'working';
  const others = mayActOn(access, row.employee_id);
  const own = access.employeeId === row.employee_id;
  const open = row.open_request_id && row.open_request_kind ? { id: row.open_request_id, kind: row.open_request_kind } : null;
  const can = (key: string) => accessService.can(access, key);
  return {
    id: row.id, day_credit: row.clock_status === 'working' ? null : dayCredit(row.worked_minutes, row.minimum_minutes, row.grace_minutes), employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
    attendance_date: row.attendance_date, shift: row.shift_id ? { id: row.shift_id, name: row.shift_name ?? '', start_time: row.shift_start ? partsOf(row.shift_start).time.slice(0, 5) : null, end_time: row.shift_end ? partsOf(row.shift_end).time.slice(0, 5) : null } : null,
    check_in_time: row.first_in ? partsOf(row.first_in).time : null, check_out_time: row.last_out ? partsOf(row.last_out).time : null,
    worked_minutes: row.worked_minutes, break_minutes: row.break_minutes, late_minutes: row.late_minutes, early_out_minutes: row.early_out_minutes,
    short_minutes: row.short_minutes, overtime_minutes: row.overtime_minutes, approved_overtime_minutes: row.approved_overtime_minutes,
    ot_status: row.ot_status as AttendanceDay['ot_status'], clock_status: row.clock_status as AttendanceDay['clock_status'], is_validated: row.is_validated,
    source: row.source, notes: row.notes, open_request: open,
    pending_reasons: pendingReasons({
      clock_status: row.clock_status, is_validated: row.is_validated, late_minutes: row.late_minutes, early_out_minutes: row.early_out_minutes,
      short_minutes: row.short_minutes, source: row.source, request_waiting: !!open,
    }),
    can: {
      // Confirming or un-confirming directly: not while a request for the day waits (that request is decided instead).
      validate: others && !running && !open && can(keys.attendance.validate),
      edit: others && !running && !row.is_validated && can(keys.attendance.edit),
      delete: others && !running && can(keys.attendance.delete),
      // The employee asks about their own closed day (to confirm it, or to correct its times) while nothing is waiting.
      request: own && !running && !open && can(keys.attendanceRequest.create),
      review: !!open && can(keys.attendanceRequest.approve) && (access.all || !own) && (open.kind !== 'confirmation' || can(keys.attendance.validate)),
    },
  };
}

/** Attendance → Attendances (team) and My Attendances (own): one row per employee per day. */
export const attendanceDayService = {
  async list(access: ResolvedAccess, query: AttendanceQuery): Promise<AttendanceList> {
    const ctx = query.view === 'own' ? accessService.require(access, keys.myAttendance.view) : accessService.require(access, keys.attendance.view);
    const { rows, total } = await repo.list(query, ctx);
    return { data: rows.map((row) => toDay(row, access)), total, page: query.page, per_page: query.per_page };
  },

  async exportCsv(access: ResolvedAccess, query: AttendanceQuery): Promise<string> {
    accessService.require(access, keys.attendance.export);
    const ctx = accessService.require(access, keys.attendance.view);
    const { rows } = await repo.list({ ...query, view: 'team', page: 1, per_page: 10_000 }, ctx);
    const minutes = (value: number) => formatDuration(value);
    return toCsv<DayRow>([
      ['Employee', (row) => row.employee_name], ['Badge ID', (row) => row.badge_id], ['Date', (row) => row.attendance_date], ['Shift', (row) => row.shift_name ?? ''],
      ['Check-in', (row) => (row.first_in ? partsOf(row.first_in).time : '')], ['Check-out', (row) => (row.last_out ? partsOf(row.last_out).time : '')],
      ['At work', (row) => minutes(row.worked_minutes)], ['Break', (row) => minutes(row.break_minutes)], ['Late (min)', (row) => row.late_minutes],
      ['Early out (min)', (row) => row.early_out_minutes], ['Short (min)', (row) => row.short_minutes], ['Overtime (min)', (row) => row.overtime_minutes],
      ['Approved overtime (min)', (row) => row.approved_overtime_minutes], ['Overtime status', (row) => row.ot_status], ['Day credit', (row) => { const credit = row.clock_status === 'working' ? null : dayCredit(row.worked_minutes, row.minimum_minutes, row.grace_minutes); return credit ? CREDIT_LABEL[credit] : ''; }], ['Status', (row) => (row.is_validated ? 'Confirmed' : 'Pending')],
    ], rows);
  },

  /** One day with its check-in / check-out sessions and its requests. Your own day, or one your scope reaches. */
  async get(access: ResolvedAccess, id: number): Promise<AttendanceDetail> {
    const row = await repo.byId(id);
    if (!row) throw AppError.notFound(DAY_NOT_FOUND);
    if (access.employeeId === row.employee_id && (accessService.can(access, keys.myAttendance.view) || accessService.can(access, keys.attendance.view))) { /* own day */ }
    else await accessService.requireReach(access, keys.attendance.view, [row.employee_id]);
    const [sessions, requests] = await Promise.all([repo.sessions(id), requestRepo.forDay(row.employee_id, row.attendance_date)]);
    return {
      ...toDay(row, access),
      sessions: sessions.map((session) => {
        const checkedIn = partsOf(session.check_in_at);
        const checkedOut = session.check_out_at ? partsOf(session.check_out_at) : null;
        return {
          id: session.id, check_in_at: session.check_in_at.toISOString(), check_out_at: session.check_out_at?.toISOString() ?? null,
          check_in_date: checkedIn.date, check_in_time: checkedIn.time, check_out_date: checkedOut?.date ?? null, check_out_time: checkedOut?.time ?? null, source: session.source,
        };
      }),
      requests: requests.map((request) => toRequest(request, access)),
    };
  },

  /** Confirm days: the approver says the hours are right. Final: a confirmed day is never set back to Pending. Never your own, never a running day. */
  async validate(access: ResolvedAccess, ids: number[], validated: boolean, userId: number) {
    accessService.require(access, keys.attendance.validate);
    if (!validated) throw AppError.conflict('A confirmed day is final and cannot be set back to Pending');
    const days = await repo.byIds(ids);
    if (days.length !== new Set(ids).size) throw AppError.notFound(DAY_NOT_FOUND);
    await accessService.requireReach(access, keys.attendance.validate, [...new Set(days.map((day) => day.employee_id))]);
    if (days.some((day) => !mayActOn(access, day.employee_id))) throw AppError.forbidden('You cannot validate your own attendance');
    if (days.some((day) => day.clock_status === 'working')) throw AppError.conflict('A day with a running check-in cannot be validated yet');
    const waiting = await repo.daysWithOpenRequest(ids);
    if (waiting.length) throw AppError.conflict(`${waiting.length === 1 ? 'A day has' : `${waiting.length} days have`} a request waiting. Decide the request in Attendance Requests instead of confirming the day directly.`);
    // A day that is already confirmed keeps who confirmed it and when: only the days still Pending are written.
    const pending = days.filter((day) => !day.is_validated).map((day) => day.id);
    if (pending.length) await repo.setValidated(pending, true, userId);
    return { updated: pending.length };
  },

  /** HR corrects one session of a day directly (no request). */
  async editSession(access: ResolvedAccess, id: number, sessionId: number, input: SessionInput, now = new Date()) {
    const row = await repo.byId(id);
    if (!row) throw AppError.notFound(DAY_NOT_FOUND);
    await accessService.requireReach(access, keys.attendance.edit, [row.employee_id]);
    if (!mayActOn(access, row.employee_id)) throw AppError.forbidden('You cannot edit your own attendance');
    if (row.is_validated) throw AppError.conflict('This day is confirmed and locked. Ask for a time change through Attendance Requests instead.');
    const session = await repo.sessionById(sessionId);
    if (!session || session.attendance_id !== id) throw AppError.notFound('Check-in / check-out not found');
    if (!session.check_out_at) throw AppError.conflict('This session is still running. The employee has to check out first.');
    await repo.transaction(async (trx) => {
      const { checkIn, checkOut } = await assertSessionFits(row.employee_id, row.attendance_date, instantsOf(input), sessionId, now, trx);
      await writeSession(trx, { employeeId: row.employee_id, date: row.attendance_date, sessionId, checkIn, checkOut, source: 'manual', now });
    });
    return this.get(access, id);
  },

  /** HR adds a missed day / session for an employee. */
  async create(access: ResolvedAccess, input: CreateDayInput, now = new Date()) {
    await accessService.requireReach(access, keys.attendance.create, [input.employee_id]);
    if (!mayActOn(access, input.employee_id)) throw AppError.forbidden('You cannot add your own attendance');
    if (input.attendance_date > dayOf(now)) throw AppError.unprocessable('The date cannot be in the future', { attendance_date: 'The date cannot be in the future' });
    const employee = await repo.transaction(async (trx) => {
      const person = await trx('employees').where({ id: input.employee_id }).first('id', 'is_active');
      if (!person?.is_active) throw AppError.unprocessable('Choose an active employee', { employee_id: 'Choose an active employee' });
      const { checkIn, checkOut } = await assertSessionFits(input.employee_id, input.attendance_date, instantsOf(input), null, now, trx);
      const attendanceId = await writeSession(trx, { employeeId: input.employee_id, date: input.attendance_date, sessionId: null, checkIn, checkOut, source: 'manual', now, notes: input.notes });
      return attendanceId;
    });
    return this.get(access, employee);
  },

  /**
   * Hourly sweep: confirms any clean closed day that is still pending (a day closes clean and confirms itself at check-out; this catches
   * the ones that predate that rule or whose waiting request was settled afterwards). Safe to run twice.
   */
  async autoConfirm(now = new Date()): Promise<number> {
    return repo.autoConfirmClean(dayOf(now));
  },

  async remove(access: ResolvedAccess, id: number) {
    const row = await repo.byId(id);
    if (!row) throw AppError.notFound(DAY_NOT_FOUND);
    await accessService.requireReach(access, keys.attendance.delete, [row.employee_id]);
    if (!mayActOn(access, row.employee_id)) throw AppError.forbidden('You cannot delete your own attendance');
    if (row.clock_status === 'working') throw AppError.conflict('The employee is checked in. They have to check out first.');
    await repo.remove(id);
  },
};
