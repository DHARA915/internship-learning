import type { Knex } from 'knex';
import { AppError } from '../../utils/AppError.js';
import { MIN_SESSION_MINUTES, MIN_SESSION_MS } from '../../utils/attendanceEngine.js';
import { dayOf, formatMoment, instantAt } from '../../utils/companyTime.js';
import { attendanceClockRepository as clockRepo } from '../../repositories/attendance/attendance.clock.repository.js';
import { attendanceDayRepository as dayRepo } from '../../repositories/attendance/attendance.day.repository.js';
import { recompute, shiftSnapshotOn } from './attendance.clock.service.js';

/** One check-in / check-out longer than this is almost certainly a forgotten check-out, so it is refused (the usual limit in attendance systems). */
const MAX_SESSION_HOURS = 16;
const MAX_SESSION_MS = MAX_SESSION_HOURS * 3_600_000;

export interface SessionTimes { check_in_date: string; check_in_time: string; check_out_date: string; check_out_time: string }

/** The check-in / check-out as instants (the form gives the company's local date and time). */
export const instantsOf = (input: SessionTimes) => ({ checkIn: instantAt(input.check_in_date, input.check_in_time), checkOut: instantAt(input.check_out_date, input.check_out_time) });

/**
 * One rule set for every way a session is written by hand (an approved request, an HR edit, an HR-created day): the pair must be in the
 * past, in order, at least a minute and at most 16 hours long, start on the attendance day (unless the check-in is left as it was) and not
 * overlap any other session of the employee.
 */
export async function assertSessionFits(
  employeeId: number, date: string, times: { checkIn: Date; checkOut: Date }, excludeSessionId: number | null, now: Date, executor: Knex | Knex.Transaction,
  options: { checkInOnDate?: boolean } = {},
): Promise<{ checkIn: Date; checkOut: Date }> {
  const { checkIn, checkOut } = times;
  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) throw AppError.unprocessable('Enter a valid check-in and check-out');
  if (checkOut <= checkIn) throw AppError.unprocessable('Check-out must be after check-in', { check_out_time: 'Check-out must be after check-in' });
  if (checkOut > now) throw AppError.unprocessable('Check-out cannot be in the future', { check_out_time: 'Check-out cannot be in the future' });
  if (checkOut.getTime() - checkIn.getTime() < MIN_SESSION_MS) throw AppError.unprocessable(`A check-in / check-out must be at least ${MIN_SESSION_MINUTES} minute long`, { check_out_time: `Must be at least ${MIN_SESSION_MINUTES} minute after check-in` });
  if (checkOut.getTime() - checkIn.getTime() > MAX_SESSION_MS) throw AppError.unprocessable(`A session cannot be longer than ${MAX_SESSION_HOURS} hours`, { check_out_time: `A session cannot be longer than ${MAX_SESSION_HOURS} hours` });
  if (options.checkInOnDate !== false && dayOf(checkIn) !== date) throw AppError.unprocessable('Check-in must be on the attendance date', { check_in_date: 'Check-in must be on the attendance date' });
  const clash = await dayRepo.overlapping(employeeId, checkIn, checkOut, excludeSessionId, executor);
  if (clash) {
    throw AppError.conflict(`This overlaps another session (${formatMoment(clash.check_in_at)} – ${clash.check_out_at ? formatMoment(clash.check_out_at) : 'still running'})`);
  }
  return { checkIn, checkOut };
}

/** One session to write: a new one (`sessionId` null) or a change to an existing one. */
export interface SessionStep { sessionId: number | null; checkIn: Date; checkOut: Date }

/**
 * What it takes to give a day the requested first check-in and last check-out, keeping the sessions in between (so a break stays):
 *  - no session yet            → one new session;
 *  - one session               → that session gets the new times;
 *  - several sessions          → the first gets the new check-in, the last gets the new check-out.
 * Every resulting session goes through the same rules as any hand-written one. Nothing is written.
 */
export async function planDayCorrection(
  employeeId: number, date: string, wanted: { checkIn: Date; checkOut: Date }, now: Date, executor: Knex | Knex.Transaction,
): Promise<SessionStep[]> {
  const day = await clockRepo.attendanceOn(employeeId, date, executor);
  if (day?.clock_status === 'working') throw AppError.conflict('The employee is still checked in on that day. Check out first.');
  const sessions = day ? (await dayRepo.sessions(day.id, executor)).filter((session) => session.check_out_at) : [];
  if (sessions.length <= 1) {
    const only = sessions[0] ?? null;
    await assertSessionFits(employeeId, date, wanted, only?.id ?? null, now, executor);
    return [{ sessionId: only?.id ?? null, checkIn: wanted.checkIn, checkOut: wanted.checkOut }];
  }
  const first = sessions[0]!;
  const last = sessions[sessions.length - 1]!;
  const firstEnd = first.check_out_at!;
  if (wanted.checkIn.getTime() > firstEnd.getTime() - MIN_SESSION_MS) {
    throw AppError.unprocessable(`The check-in must be before the first check-out (${formatMoment(firstEnd)})`, { check_in_time: `Must be before ${formatMoment(firstEnd)}` });
  }
  if (wanted.checkOut.getTime() < last.check_in_at.getTime() + MIN_SESSION_MS) {
    throw AppError.unprocessable(`The check-out must be after the last check-in (${formatMoment(last.check_in_at)})`, { check_out_time: `Must be after ${formatMoment(last.check_in_at)}` });
  }
  await assertSessionFits(employeeId, date, { checkIn: wanted.checkIn, checkOut: firstEnd }, first.id, now, executor);
  await assertSessionFits(employeeId, date, { checkIn: last.check_in_at, checkOut: wanted.checkOut }, last.id, now, executor, { checkInOnDate: false });
  return [{ sessionId: first.id, checkIn: wanted.checkIn, checkOut: firstEnd }, { sessionId: last.id, checkIn: last.check_in_at, checkOut: wanted.checkOut }];
}

/**
 * Saves sessions on the employee's day (creating the day with its shift snapshot when it does not exist yet), works the day's totals out
 * again and sets the day's confirmation: Confirmed by whoever approved the request or entered the times (`confirmedBy`), Pending when nobody did. Keeps an approved overtime inside the hours the corrected day really has.
 */
export async function writeSessions(trx: Knex.Transaction, args: {
  employeeId: number; date: string; steps: SessionStep[]; source: 'request' | 'manual'; now: Date; notes?: string; confirmedBy?: number;
}): Promise<number> {
  const existing = await clockRepo.attendanceOn(args.employeeId, args.date, trx);
  const attendanceId = existing?.id ?? await clockRepo.ensureAttendance({ employee_id: args.employeeId, attendance_date: args.date, ...(await shiftSnapshotOn(args.employeeId, args.date, trx)) }, trx);
  for (const step of args.steps) {
    if (step.sessionId) await dayRepo.updateSession(step.sessionId, { check_in_at: step.checkIn, check_out_at: step.checkOut, source: args.source }, trx);
    else await dayRepo.insertSession({ attendance_id: attendanceId, employee_id: args.employeeId, check_in_at: step.checkIn, check_out_at: step.checkOut, source: args.source }, trx);
  }
  const running = await clockRepo.openActivity(args.employeeId, trx);
  await recompute(trx, attendanceId, args.now, running?.attendance_id === attendanceId ? 'working' : 'closed');
  const confirmed = args.confirmedBy !== undefined && running?.attendance_id !== attendanceId;
  await dayRepo.patchDay(attendanceId, {
    source: args.source, is_validated: confirmed, validated_by: confirmed ? args.confirmedBy : null, validated_at: confirmed ? args.now : null, ...(args.notes ? { notes: args.notes } : {}),
  }, trx);
  const day = await dayRepo.byId(attendanceId, trx);
  if (day && day.approved_overtime_minutes > day.overtime_minutes) {
    await dayRepo.patchDay(attendanceId, { approved_overtime_minutes: day.overtime_minutes, ot_status: day.overtime_minutes > 0 ? 'approved' : 'none' }, trx);
  }
  return attendanceId;
}

/** One session (HR edit, an HR-created day, or an older single-session request). */
export const writeSession = (trx: Knex.Transaction, args: {
  employeeId: number; date: string; sessionId: number | null; checkIn: Date; checkOut: Date; source: 'request' | 'manual'; now: Date; notes?: string; confirmedBy?: number;
}) => writeSessions(trx, { employeeId: args.employeeId, date: args.date, steps: [{ sessionId: args.sessionId, checkIn: args.checkIn, checkOut: args.checkOut }], source: args.source, now: args.now, notes: args.notes, confirmedBy: args.confirmedBy });
