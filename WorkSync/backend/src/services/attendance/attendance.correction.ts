import type { Knex } from 'knex';
import { AppError } from '../../utils/AppError.js';
import { dayOf, formatMoment, instantAt } from '../../utils/companyTime.js';
import { attendanceClockRepository as clockRepo } from '../../repositories/attendance/attendance.clock.repository.js';
import { attendanceDayRepository as dayRepo } from '../../repositories/attendance/attendance.day.repository.js';
import { recompute, shiftSnapshotOn } from './attendance.clock.service.js';

const MAX_SESSION_MS = 24 * 3_600_000;

export interface SessionTimes { check_in_date: string; check_in_time: string; check_out_date: string; check_out_time: string }

/** The check-in / check-out as instants (the form gives the company's local date and time). */
export const instantsOf = (input: SessionTimes) => ({ checkIn: instantAt(input.check_in_date, input.check_in_time), checkOut: instantAt(input.check_out_date, input.check_out_time) });

/**
 * One rule set for every way a session is written by hand (an approved request, an HR edit, an HR-created day): the pair must be in the
 * past, in order, no longer than a day, start on the attendance day and not overlap any other session of the employee.
 */
export async function assertSessionFits(
  employeeId: number, date: string, times: { checkIn: Date; checkOut: Date }, excludeSessionId: number | null, now: Date, executor: Knex | Knex.Transaction,
): Promise<{ checkIn: Date; checkOut: Date }> {
  const { checkIn, checkOut } = times;
  if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime())) throw AppError.unprocessable('Enter a valid check-in and check-out');
  if (checkOut <= checkIn) throw AppError.unprocessable('Check-out must be after check-in', { check_out_time: 'Check-out must be after check-in' });
  if (checkOut > now) throw AppError.unprocessable('Check-out cannot be in the future', { check_out_time: 'Check-out cannot be in the future' });
  if (checkOut.getTime() - checkIn.getTime() > MAX_SESSION_MS) throw AppError.unprocessable('A session cannot be longer than 24 hours', { check_out_time: 'A session cannot be longer than 24 hours' });
  if (dayOf(checkIn) !== date) throw AppError.unprocessable('Check-in must be on the attendance date', { check_in_date: 'Check-in must be on the attendance date' });
  const clash = await dayRepo.overlapping(employeeId, checkIn, checkOut, excludeSessionId, executor);
  if (clash) {
    throw AppError.conflict(`This overlaps another session (${formatMoment(clash.check_in_at)} – ${clash.check_out_at ? formatMoment(clash.check_out_at) : 'still running'})`);
  }
  return { checkIn, checkOut };
}

/**
 * Saves one session on the employee's day (creating the day with its shift snapshot when it does not exist yet), works the day's totals out
 * again and sends the day back to "not validated". Keeps an approved overtime inside the hours the corrected day really has.
 */
export async function writeSession(trx: Knex.Transaction, args: {
  employeeId: number; date: string; sessionId: number | null; checkIn: Date; checkOut: Date; source: 'request' | 'manual'; now: Date; notes?: string;
}): Promise<number> {
  const existing = await clockRepo.attendanceOn(args.employeeId, args.date, trx);
  const attendanceId = existing?.id ?? await clockRepo.ensureAttendance({ employee_id: args.employeeId, attendance_date: args.date, ...(await shiftSnapshotOn(args.employeeId, args.date, trx)) }, trx);
  if (args.sessionId) await dayRepo.updateSession(args.sessionId, { check_in_at: args.checkIn, check_out_at: args.checkOut, source: args.source === 'request' ? 'request' : 'manual' }, trx);
  else await dayRepo.insertSession({ attendance_id: attendanceId, employee_id: args.employeeId, check_in_at: args.checkIn, check_out_at: args.checkOut, source: args.source === 'request' ? 'request' : 'manual' }, trx);
  const running = await clockRepo.openActivity(args.employeeId, trx);
  await recompute(trx, attendanceId, args.now, running?.attendance_id === attendanceId ? 'working' : 'closed');
  await dayRepo.patchDay(attendanceId, { source: args.source, is_validated: false, validated_by: null, validated_at: null, ...(args.notes ? { notes: args.notes } : {}) }, trx);
  const day = await dayRepo.byId(attendanceId, trx);
  if (day && day.approved_overtime_minutes > day.overtime_minutes) {
    await dayRepo.patchDay(attendanceId, { approved_overtime_minutes: day.overtime_minutes, ot_status: day.overtime_minutes > 0 ? 'approved' : 'none' }, trx);
  }
  return attendanceId;
}
