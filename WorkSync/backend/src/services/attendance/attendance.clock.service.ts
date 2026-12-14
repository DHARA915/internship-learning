import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { applyLeaveToShift, isCleanDay, MIN_SESSION_MINUTES, MIN_SESSION_MS, summarizeDay, type ShiftDay } from '../../utils/attendanceEngine.js';
import { dayOf, formatMoment, instantAt } from '../../utils/companyTime.js';
import { pickShift } from '../../utils/effectiveShift.js';
import { addDays, weekdayOf } from '../../utils/rotation.js';
import { accessService } from '../access/access.service.js';
import { leaveAttendanceService } from '../leave/leave.attendance.service.js';
import { shiftRosterRepository as rosterRepo } from '../../repositories/employee/employee.shiftRoster.repository.js';
import { attendanceClockRepository as repo, type AttendanceRow } from '../../repositories/attendance/attendance.clock.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ClockState } from '../../types/attendance/attendance.clock.types.js';
import type { Knex } from 'knex';

/** How many days back a "closed automatically" notice is still shown. */
const AUTO_CLOSED_NOTICE_DAYS = 3;
const POSTGRES_UNIQUE_VIOLATION = '23505';

const requireEmployee = (access: ResolvedAccess): number => {
  accessService.require(access, PERMISSION_KEYS.attendanceClock.use);
  if (!access.employeeId) throw AppError.forbidden('Your account has no employee profile, so there is no clock to use');
  return access.employeeId;
};
const alreadyCheckedIn = (since: Date) => AppError.conflict(`You are already checked in (since ${formatMoment(since)}). Check out first.`);

/** The shift (and its times) the employee works on a date, copied onto the day's row so a later shift edit never rewrites history. */
export async function shiftSnapshotOn(employeeId: number, date: string, executor: Knex | Knex.Transaction) {
  const snapshot = await plannedShiftOn(employeeId, date, executor);
  // Approved leave changes what the day is judged on (half a day of leave halves the shift, a full day judges nothing).
  return snapshot.shift_start ? applyLeaveToShift(snapshot, (await leaveAttendanceService.on(employeeId, date))?.part ?? null) : snapshot;
}

async function plannedShiftOn(employeeId: number, date: string, executor: Knex | Knex.Transaction) {
  const none = { shift_id: null, shift_start: null, shift_end: null, minimum_minutes: 0, grace_minutes: 0 };
  const regularShiftId = await repo.regularShiftId(employeeId, executor);
  const [requests, rotations, overrides] = await Promise.all([
    rosterRepo.requests([employeeId], date, date), rosterRepo.rotations([employeeId], date), rosterRepo.overrides([employeeId], date, date),
  ]);
  const choice = pickShift({ employeeId, regularShiftId, date, requests, rotations, override: overrides[0] });
  if (!choice.shiftId) return none;
  const shift = await repo.dayShift(choice.shiftId, weekdayOf(date), executor);
  if (!shift) return none;
  // A shift with no hours for this weekday (a day off) or no schedule at all: keep the shift, judge nothing.
  if (!shift.day) return { ...none, shift_id: shift.shift_id, grace_minutes: shift.grace_minutes };
  const start = instantAt(date, shift.day.start_time);
  let end = instantAt(date, shift.day.end_time);
  if (shift.day.is_night_shift || end <= start) end = instantAt(addDays(date, 1), shift.day.end_time);
  return { shift_id: shift.shift_id, shift_start: start, shift_end: end, minimum_minutes: shift.day.minimum_working_minutes, grace_minutes: shift.grace_minutes };
}

const shiftDayOf = (row: Pick<AttendanceRow, 'shift_start' | 'shift_end' | 'minimum_minutes' | 'grace_minutes'>): ShiftDay | null =>
  row.shift_start && row.shift_end ? { start: row.shift_start, end: row.shift_end, minimumMinutes: row.minimum_minutes, graceMinutes: row.grace_minutes } : null;

/** Works the day's totals and flags out again from its check-in / check-out pairs and saves them on the day's row. */
export async function recompute(trx: Knex.Transaction, attendanceId: number, now: Date, clockStatus: 'working' | 'closed' | 'auto_closed') {
  const row = await repo.attendanceById(attendanceId, trx);
  if (!row) throw AppError.notFound('Attendance not found');
  const summary = summarizeDay(await repo.pairs(attendanceId, trx), shiftDayOf(row), now);
  // `ot_status` belongs to the overtime request (Attendance Requests); the engine only reports the hours worked beyond the minimum.
  const otStatus = row.ot_status;
  // A clean day confirms itself as it closes; a running, auto-closed or problem day waits for a manager or HR.
  const confirmed = clockStatus === 'closed' && isCleanDay(summary, { closedNormally: true, clockOnly: row.source === 'clock', requestWaiting: await repo.hasWaitingRequest(row.employee_id, row.attendance_date, trx) });
  await repo.saveSummary(attendanceId, {
    first_in: summary.firstIn, last_out: summary.lastOut, worked_minutes: summary.workedMinutes, break_minutes: summary.breakMinutes,
    late_minutes: summary.lateMinutes, early_out_minutes: summary.earlyOutMinutes, short_minutes: summary.shortMinutes,
    overtime_minutes: summary.overtimeMinutes, ot_status: otStatus, clock_status: clockStatus,
    is_validated: confirmed, validated_by: null, validated_at: confirmed ? now : null,
  }, trx);
}

/**
 * When a session nobody closed should end: the shift's automatic check-out time if it has one (and it is after the check-in),
 * a night shift's end, otherwise the end of the attendance day.
 */
async function closingTimeFor(session: { attendance_date: string; check_in_at: Date; shift_id: number | null; shift_end: Date | null }): Promise<Date> {
  const endOfDay = instantAt(addDays(session.attendance_date, 1), '00:00');
  if (!session.shift_id) return endOfDay;
  const shift = await repo.dayShift(session.shift_id, weekdayOf(session.attendance_date));
  const day = shift?.day;
  if (!day) return endOfDay;
  let closeAt: Date | null = null;
  if (day.auto_checkout && day.auto_checkout_time) {
    closeAt = instantAt(day.is_night_shift || day.auto_checkout_time <= day.start_time ? addDays(session.attendance_date, 1) : session.attendance_date, day.auto_checkout_time);
  } else if (day.is_night_shift && session.shift_end) closeAt = session.shift_end;
  return closeAt && closeAt > session.check_in_at ? closeAt : endOfDay;
}

/** Attendance → Check-in / Check-out clock. Only the employee, for themselves; times are the server's, never the browser's. */
export const attendanceClockService = {
  /** Where the clock is now, for the top bar. */
  async state(access: ResolvedAccess, now = new Date()): Promise<ClockState> {
    const employeeId = requireEmployee(access);
    const open = await repo.openActivity(employeeId);
    const today = dayOf(now);
    const [attendance, autoClosed, leave] = await Promise.all([
      open ? repo.attendanceById(open.attendance_id) : repo.attendanceOn(employeeId, today),
      repo.latestAutoClosed(employeeId, addDays(today, -AUTO_CLOSED_NOTICE_DAYS)),
      leaveAttendanceService.on(employeeId, today),
    ]);
    const notice = autoClosed?.last_out ? { attendance_date: autoClosed.attendance_date as string, closed_at: (autoClosed.last_out as Date).toISOString(), closed_label: formatMoment(autoClosed.last_out as Date) } : null;
    const empty: ClockState = {
      server_time: now.toISOString(), status: 'not_started', attendance_date: null, since: null, first_in: null, last_out: null,
      worked_seconds: 0, break_minutes: 0, sessions: 0, auto_closed: notice, leave_today: leave ? { leave_type: leave.leave_type, payment: leave.payment, part: leave.part } : null,
    };
    if (!attendance) return empty;
    const pairs = await repo.pairs(attendance.id);
    if (!pairs.length) return empty;
    const summary = summarizeDay(pairs, shiftDayOf(attendance), now);
    return {
      ...empty, status: open ? 'running' : 'checked_out', attendance_date: attendance.attendance_date, since: open ? open.check_in_at.toISOString() : null,
      first_in: summary.firstIn?.toISOString() ?? null, last_out: summary.lastOut?.toISOString() ?? null,
      worked_seconds: summary.workedSeconds, break_minutes: summary.breakMinutes, sessions: pairs.length,
    };
  },

  /** Starts a new session; creates the day (with its shift snapshot) if needed. Refused if a session is already running or the day is confirmed. */
  async checkIn(access: ResolvedAccess, now = new Date()): Promise<ClockState> {
    const employeeId = requireEmployee(access);
    const employee = await repo.employee(employeeId);
    if (!employee?.is_active) throw AppError.forbidden('An archived employee cannot check in');
    try {
      await repo.transaction(async (trx) => {
        const open = await repo.openActivity(employeeId, trx, true);
        if (open) throw alreadyCheckedIn(open.check_in_at);
        const date = dayOf(now);
        const existing = await repo.attendanceOn(employeeId, date, trx);
        // A day a manager, HR or an approved request confirmed is locked: clocking in again would silently undo that confirmation.
        if (existing?.is_validated && existing.validated_by !== null) throw AppError.conflict('Today is already confirmed. Ask for a time change in Attendance Requests if something is missing.');
        const attendanceId = existing?.id ?? await repo.ensureAttendance({ employee_id: employeeId, attendance_date: date, ...(await shiftSnapshotOn(employeeId, date, trx)) }, trx);
        await repo.insertActivity({ attendance_id: attendanceId, employee_id: employeeId, check_in_at: now, source: 'clock' }, trx);
        await recompute(trx, attendanceId, now, 'working');
      });
    } catch (error) {
      // Two presses at the same instant: the database allows only one running session.
      if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) throw AppError.conflict('You are already checked in. Check out first.');
      throw error;
    }
    return this.state(access, now);
  },

  /** Closes the running session (enforcing the minimum session length) and recomputes the day's totals and confirmation. */
  async checkOut(access: ResolvedAccess, now = new Date()): Promise<ClockState> {
    const employeeId = requireEmployee(access);
    await repo.transaction(async (trx) => {
      const open = await repo.openActivity(employeeId, trx, true);
      if (!open) throw AppError.conflict('You are not checked in');
      const at = now < open.check_in_at ? open.check_in_at : now;
      if (at.getTime() - open.check_in_at.getTime() < MIN_SESSION_MS) {
        throw AppError.conflict(`You checked in less than ${MIN_SESSION_MINUTES} minute ago. Wait a moment before checking out.`);
      }
      await repo.closeActivity(open.id, at, 'clock', trx);
      await recompute(trx, open.attendance_id, at, 'closed');
    });
    return this.state(access, now);
  },

  /** Logging out is refused while a session is running. */
  async assertCanLogout(employeeId: number | null) {
    if (!employeeId) return;
    if (await repo.openActivity(employeeId)) throw AppError.conflict('You are still checked in. Check out first, then log out.');
  },

  /** Hourly job: closes sessions nobody closed and marks the day auto-closed. Safe to run twice. */
  async closeForgotten(now = new Date()): Promise<{ closed: number }> {
    let closed = 0;
    for (const session of await repo.openSessions()) {
      const closeAt = await closingTimeFor(session);
      if (closeAt > now) continue;
      await repo.transaction(async (trx) => {
        const still = await repo.openActivity(session.employee_id, trx, true);
        if (!still || still.id !== session.id) return; // closed by the employee in the meantime
        await repo.closeActivity(session.id, closeAt, 'auto', trx);
        await recompute(trx, session.attendance_id, closeAt, 'auto_closed');
        closed += 1;
      });
    }
    return { closed };
  },
};
