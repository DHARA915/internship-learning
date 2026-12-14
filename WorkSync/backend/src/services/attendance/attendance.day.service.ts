import { PERMISSION_KEYS } from '../../permissions/index.js';
import { pendingReasons } from '../../utils/attendanceReasons.js';
import { AppError } from '../../utils/AppError.js';
import { partsOf, dayOf } from '../../utils/companyTime.js';
import { toCsv } from '../../utils/csv.js';
import { dayCredit, formatDuration, MIN_OVERTIME_MINUTES, type DayCredit } from '../../utils/attendanceEngine.js';
import { accessService } from '../access/access.service.js';
import { leaveAttendanceService } from '../leave/leave.attendance.service.js';
import { attendanceDayRepository as repo, type DayRow } from '../../repositories/attendance/attendance.day.repository.js';
import { attendanceRequestRepository as requestRepo } from '../../repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AttendanceDay, AttendanceDetail, AttendanceList, LeaveMark } from '../../types/attendance/attendance.types.js';
import type { AttendanceQuery, CreateDayInput, SessionInput } from '../../validators/attendance/attendance.day.validator.js';
import { assertSessionFits, instantsOf, writeSession } from './attendance.correction.js';
import { toRequest } from './attendance.request.mapper.js';

const CREDIT_LABEL: Record<DayCredit, string> = { full: 'Full Day', half: 'Half Day', absent: 'Absent' };
const keys = PERMISSION_KEYS;
const WAITING_REQUEST = 'The employee has a request for this day waiting. Decide it in Attendance Requests instead of changing the times here.';
const DAY_NOT_FOUND = 'Attendance not found';

/** Nobody edits or deletes their own day, and HR only that of people below them on the HR ladder (access.service.ts). Needs `preloadRanks` for the row's employee. */
const mayActOn = (access: ResolvedAccess, employeeId: number) => accessService.mayActOn(access, employeeId);

/** Shapes a day row for the API: day credit, shift snapshot, pending reasons and the viewer's `can` flags. */
function toDay(row: DayRow, access: ResolvedAccess, leave: LeaveMark | null = null): AttendanceDay {
  const running = row.clock_status === 'working';
  const others = mayActOn(access, row.employee_id);
  const own = access.employeeId === row.employee_id;
  const open = row.open_request_id && row.open_request_kind ? { id: row.open_request_id, kind: row.open_request_kind } : null;
  const can = (key: string) => accessService.can(access, key);
  const changeableOvertime = !!row.latest_overtime_id && row.latest_overtime_status !== 'approved';
  return {
    id: row.id, day_credit: row.clock_status === 'working' ? null : dayCredit(row.worked_minutes, row.minimum_minutes, row.grace_minutes), employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
    leave, attendance_date: row.attendance_date, shift: row.shift_id ? { id: row.shift_id, name: row.shift_name ?? '', start_time: row.shift_start ? partsOf(row.shift_start).time.slice(0, 5) : null, end_time: row.shift_end ? partsOf(row.shift_end).time.slice(0, 5) : null } : null,
    check_in_time: row.first_in ? partsOf(row.first_in).time : null, check_out_time: row.last_out ? partsOf(row.last_out).time : null,
    worked_minutes: row.worked_minutes, break_minutes: row.break_minutes, late_minutes: row.late_minutes, early_out_minutes: row.early_out_minutes,
    short_minutes: row.short_minutes, overtime_minutes: row.overtime_minutes, approved_overtime_minutes: row.approved_overtime_minutes,
    ot_status: row.ot_status as AttendanceDay['ot_status'], clock_status: row.clock_status as AttendanceDay['clock_status'], is_validated: row.is_validated,
    source: row.source, notes: row.notes, open_request: open, open_overtime: row.open_overtime_id ? { id: row.open_overtime_id } : null,
    overtime_request: row.latest_overtime_id && row.latest_overtime_status ? { id: row.latest_overtime_id, status: row.latest_overtime_status === 'cancelled' ? 'rejected' : row.latest_overtime_status as 'requested' | 'approved' | 'rejected' } : null,
    pending_reasons: pendingReasons({
      clock_status: row.clock_status, is_validated: row.is_validated, late_minutes: row.late_minutes, early_out_minutes: row.early_out_minutes,
      short_minutes: row.short_minutes, source: row.source, request_waiting: !!open,
    }),
    can: {
      // Not while the employee's request for the day waits: that request is decided instead (an edit would confirm the day under it).
      edit: others && !running && !row.is_validated && !open && can(keys.attendance.edit),
      delete: others && !running && can(keys.attendance.delete),
      // The employee asks about their own Pending day (to confirm it, or to correct its times) while nothing is waiting. A Confirmed day is final.
      request: own && !running && !open && !row.is_validated && can(keys.attendanceRequest.create),
      // The employee applies for the overtime of their own closed day: from 30 minutes, with no request waiting or already approved.
      request_overtime: own && !running && row.overtime_minutes >= MIN_OVERTIME_MINUTES && (row.ot_status === 'none' || row.ot_status === 'rejected') && can(keys.attendanceRequest.create),
      // A day is only ever confirmed by deciding a request: the employee's confirmation / time change, or (for overtime) the overtime request.
      review: !!open && can(keys.attendanceRequest.approve) && (access.all || !own) && (open.kind !== 'confirmation' || can(keys.attendance.validate)),
      // The employee's own overtime request can be changed or withdrawn until it is approved (a rejected one too: it can be corrected and sent again).
      edit_overtime: own && changeableOvertime && can(keys.attendanceRequest.edit),
      delete_overtime: own && changeableOvertime && can(keys.attendanceRequest.delete),
      review_overtime: !!row.open_overtime_id && can(keys.attendanceRequest.approve) && can(keys.attendance.approveOvertime) && (access.all || !own),
    },
  };
}

/** Attendance → Attendances (team) and My Attendances (own): one row per employee per day. */
export const attendanceDayService = {
  /** Lists attendance days (own or team) with each day's approved leave mark, paged. */
  async list(access: ResolvedAccess, query: AttendanceQuery): Promise<AttendanceList> {
    const ctx = query.view === 'own' ? accessService.require(access, keys.myAttendance.view) : accessService.require(access, keys.attendance.view);
    const { rows, total } = await repo.list(query, ctx);
    // Approved leave covering the listed days (read from Leave once for the page).
    const dates = rows.map((row) => row.attendance_date).sort();
    const leaveDays = dates.length ? await leaveAttendanceService.daysBetween(dates[0]!, dates.at(-1)!, { employeeIds: [...new Set(rows.map((row) => row.employee_id))] }) : [];
    const leaveOf = (row: DayRow): LeaveMark | null => {
      const found = leaveDays.find((day) => day.employee_id === row.employee_id && day.date === row.attendance_date);
      return found ? { leave_type: found.leave_type, payment: found.payment, part: found.part } : null;
    };
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => toDay(row, access, leaveOf(row))), total, page: query.page, per_page: query.per_page };
  },

  /** The whole (unpaged) filtered team attendance list as a CSV string. */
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
    await accessService.preloadRanks([row.employee_id]);
    const [sessions, requests, leave] = await Promise.all([repo.sessions(id), requestRepo.forDay(row.employee_id, row.attendance_date), leaveAttendanceService.on(row.employee_id, row.attendance_date)]);
    return {
      ...toDay(row, access, leave ? { leave_type: leave.leave_type, payment: leave.payment, part: leave.part } : null),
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

  /** HR corrects one session of a day directly (no request). HR entering the times is the review: the day is Confirmed by them. */
  async editSession(access: ResolvedAccess, id: number, sessionId: number, input: SessionInput, userId: number, now = new Date()) {
    const row = await repo.byId(id);
    if (!row) throw AppError.notFound(DAY_NOT_FOUND);
    await accessService.requireReach(access, keys.attendance.edit, [row.employee_id]);
    await accessService.assertMayActOn(access, [row.employee_id], 'edit the attendance of');
    if (row.is_validated) throw AppError.conflict('This day is confirmed and locked. Ask for a time change through Attendance Requests instead.');
    const session = await repo.sessionById(sessionId);
    if (!session || session.attendance_id !== id) throw AppError.notFound('Check-in / check-out not found');
    if (!session.check_out_at) throw AppError.conflict('This session is still running. The employee has to check out first.');
    await repo.transaction(async (trx) => {
      if (await requestRepo.hasOpenDayRequest(row.employee_id, row.attendance_date, null, trx)) throw AppError.conflict(WAITING_REQUEST);
      const { checkIn, checkOut } = await assertSessionFits(row.employee_id, row.attendance_date, instantsOf(input), sessionId, now, trx);
      await writeSession(trx, { employeeId: row.employee_id, date: row.attendance_date, sessionId, checkIn, checkOut, source: 'manual', now, confirmedBy: userId });
    });
    return this.get(access, id);
  },

  /** HR adds a missed day / session for an employee. Like an edit, it is Confirmed by the HR user who entered it. */
  async create(access: ResolvedAccess, input: CreateDayInput, userId: number, now = new Date()) {
    await accessService.requireReach(access, keys.attendance.create, [input.employee_id]);
    await accessService.assertMayActOn(access, [input.employee_id], 'add attendance for');
    if (input.attendance_date > dayOf(now)) throw AppError.unprocessable('The date cannot be in the future', { attendance_date: 'The date cannot be in the future' });
    const employee = await repo.transaction(async (trx) => {
      const person = await repo.employeeState(input.employee_id, trx);
      if (!person?.is_active) throw AppError.unprocessable('Choose an active employee', { employee_id: 'Choose an active employee' });
      if (await requestRepo.hasOpenDayRequest(input.employee_id, input.attendance_date, null, trx)) throw AppError.conflict(WAITING_REQUEST);
      const { checkIn, checkOut } = await assertSessionFits(input.employee_id, input.attendance_date, instantsOf(input), null, now, trx);
      const attendanceId = await writeSession(trx, { employeeId: input.employee_id, date: input.attendance_date, sessionId: null, checkIn, checkOut, source: 'manual', now, notes: input.notes, confirmedBy: userId });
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

  /** Deletes an attendance day (its requests cascade) within the viewer's scope; refused while a session is still running. */
  async remove(access: ResolvedAccess, id: number) {
    const row = await repo.byId(id);
    if (!row) throw AppError.notFound(DAY_NOT_FOUND);
    await accessService.requireReach(access, keys.attendance.delete, [row.employee_id]);
    await accessService.assertMayActOn(access, [row.employee_id], 'delete the attendance of');
    if (row.clock_status === 'working') throw AppError.conflict('The employee is checked in. They have to check out first.');
    await repo.remove(id);
  },
};
