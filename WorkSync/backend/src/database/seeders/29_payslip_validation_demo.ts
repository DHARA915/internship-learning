import type { Knex } from 'knex';
import { instantAt } from '../../utils/companyTime.js';
import { eachDate, isHolidayOn, isWeeklyOff, monthRange } from '../../utils/leaveCalendar.js';
import { leaveAttendanceRepository } from '../../repositories/leave/leave.attendance.repository.js';
import { leaveAttendanceService } from '../../services/leave/leave.attendance.service.js';

/** Marks the days this seeder wrote, so a second run knows they are there and `db:reset-payroll` can compare them with the payslips. */
export const VALIDATION_NOTE = 'Payslip validation demo';
/** The case number is written after the note ("Payslip validation demo #2"). */
/** Marks the Unpaid Leave requests this seeder wrote, so the reset removes them with the days. */
export const VALIDATION_LEAVE_NOTE = 'Payslip validation demo: unpaid leave';
export const caseOfNote = (notes: string) => Number(notes.split('#')[1]);

/** What each chosen employee's month is shaped to show: days with no attendance, half days, approved overtime (days of 90 minutes) and short hourly days. */
export interface ValidationCase {
  label: string; absentDays: number; halfDays: number; overtimeDays: number; shortDays: number;
  /** Whole days and half days of approved Unpaid Leave written for the month (they count as loss of pay, not as absent). */
  unpaidLeaveDays?: number; unpaidHalfDays?: number;
}
export const VALIDATION_CASES: ValidationCase[] = [
  { label: 'Full month with approved overtime', absentDays: 0, halfDays: 0, overtimeDays: 4, shortDays: 0 },
  { label: 'Two absent days and overtime', absentDays: 2, halfDays: 0, overtimeDays: 2, shortDays: 0 },
  { label: 'One half day (worked 60% of the minimum)', absentDays: 0, halfDays: 1, overtimeDays: 0, shortDays: 0 },
  { label: 'Absent day, half day and overtime', absentDays: 1, halfDays: 1, overtimeDays: 3, shortDays: 0 },
  { label: 'Full month, no overtime', absentDays: 0, halfDays: 0, overtimeDays: 0, shortDays: 0 },
  { label: 'Three absent days', absentDays: 3, halfDays: 0, overtimeDays: 0, shortDays: 0 },
  { label: 'Two half days and overtime', absentDays: 0, halfDays: 2, overtimeDays: 2, shortDays: 0 },
  { label: 'Two days of approved unpaid leave and overtime', absentDays: 0, halfDays: 0, overtimeDays: 1, shortDays: 0, unpaidLeaveDays: 2 },
  { label: 'Half day of unpaid leave and an absent day', absentDays: 1, halfDays: 0, overtimeDays: 0, shortDays: 0, unpaidHalfDays: 1 },
  { label: 'Hourly: short days, absent days, overtime', absentDays: 2, halfDays: 0, overtimeDays: 2, shortDays: 3 },
];
const OVERTIME_MINUTES = 90;
const DEFAULT_SHIFT = { start: '09:00', minimum: 480 };

const clock = (time: string, plusMinutes: number) => {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  const total = hours * 60 + minutes + plusMinutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * Attendance and approved overtime for the last finished month of a few employees, so payslips can be checked by hand (development only).
 * Each person gets a clean month shaped by their case: some working days have no attendance (absent), some are half days, some carry approved overtime,
 * and an hourly employee also gets short days. Their approved leave is respected (no attendance on a leave day), so the payslip's loss of pay is
 * absent + half days + unpaid leave and its overtime is exactly the approved minutes. Written once: it does nothing when its days already exist.
 */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('attendances').where('notes', 'like', `${VALIDATION_NOTE}%`).first('id')) return;
  await knex('leave_requests').where({ description: VALIDATION_LEAVE_NOTE }).delete();
  const today = new Date();
  const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  const { start, end } = monthRange(month);

  const contracts = await knex('employee_contracts as c').join('employees as e', 'e.id', 'c.employee_id').where('e.is_active', true)
    .whereIn('c.contract_status', ['active', 'expired', 'terminated']).andWhere('c.contract_start_date', '<=', start)
    .andWhere((inner) => inner.whereNull('c.contract_end_date').orWhere('c.contract_end_date', '>=', end))
    .leftJoin('employee_work_info as w', 'w.employee_id', 'c.employee_id')
    .orderBy('c.employee_id').select('c.employee_id', 'c.wage_type', 'w.shift_id as shift_id');
  // Night shifts cross midnight: the demo days are only written for day shifts, so those contracts are not chosen.
  const nightShifts = new Set((await knex('shift_schedules').where({ is_night_shift: true }).distinct('shift_id')).map((row) => row.shift_id as number));
  const dayContracts = contracts.filter((contract) => !nightShifts.has(contract.shift_id as number));
  const hourly = dayContracts.filter((contract) => contract.wage_type === 'hourly').slice(0, 1);
  const monthly = dayContracts.filter((contract) => contract.wage_type === 'monthly').slice(0, VALIDATION_CASES.length - 1);
  const chosen = [...monthly.map((contract, index) => ({ contract, caseIndex: index })), ...hourly.map((contract) => ({ contract, caseIndex: VALIDATION_CASES.length - 1 }))];
  if (!chosen.length) return;

  const [weeklyOffs, holidays] = await Promise.all([leaveAttendanceRepository.weeklyOffs(), leaveAttendanceRepository.holidaysForAll()]);
  const dates = eachDate(start, end);

  for (const { contract, caseIndex } of chosen) {
    const caseDef = VALIDATION_CASES[caseIndex]!;
    const employeeId = contract.employee_id as number;
    const companyId = (await knex('employee_work_info').where({ employee_id: employeeId }).first('company_id'))?.company_id ?? null;
    const offs = weeklyOffs.filter((rule) => rule.company_id === null || rule.company_id === companyId);
    const companyHolidays = holidays.filter((holiday) => holiday.company_id === null || holiday.company_id === companyId);
    const workingDates = dates.filter((date) => !isWeeklyOff(date, offs) && !companyHolidays.some((holiday) => isHolidayOn(date, holiday)));
    const leave = await leaveAttendanceService.daysBetween(start, end, { employeeIds: [employeeId] });
    const leaveByDate = new Map<string, number>();
    for (const entry of leave) leaveByDate.set(entry.date, (leaveByDate.get(entry.date) ?? 0) + (entry.part === 'full' ? 1 : 0.5));
    const shiftRow = contract.shift_id ? await knex('shift_schedules').where({ shift_id: contract.shift_id }).orderBy('minimum_working_minutes', 'desc')
      .first(knex.raw("to_char(start_time, 'HH24:MI') as start_time"), 'minimum_working_minutes', 'is_night_shift') : undefined;
    if (shiftRow?.is_night_shift) continue; // night shifts cross midnight: the demo days are only written for day shifts
    const shift = shiftRow?.minimum_working_minutes > 0 ? { start: shiftRow.start_time as string, minimum: shiftRow.minimum_working_minutes as number } : DEFAULT_SHIFT;
    const graceRow = contract.shift_id ? await knex('shifts').where({ id: contract.shift_id }).first('grace_minutes') : undefined;

    // Days without leave are the ones that can be absent, half, short or carry overtime; the rest are plain full days.
    const free = workingDates.filter((date) => !leaveByDate.has(date));
    const unpaidType = (caseDef.unpaidLeaveDays || caseDef.unpaidHalfDays) ? await knex('leave_types').where({ payment: 'unpaid' }).first('id') : undefined;
    const take = (count: number) => (count > 0 ? free.splice(Math.max(0, free.length - count), count) : []);
    // Unpaid leave is approved leave: it is written first (the days it covers are skipped below, like any leave day).
    if (unpaidType) {
      const writeLeave = async (date: string, breakdown: 'full' | 'second_half') => {
        await knex('leave_requests').insert({
          employee_id: employeeId, leave_type_id: unpaidType.id, start_date: date, end_date: date, start_breakdown: breakdown, end_breakdown: breakdown,
          days: breakdown === 'full' ? 1 : 0.5, description: VALIDATION_LEAVE_NOTE, status: 'approved', decided_at: knex.fn.now(),
        });
        leaveByDate.set(date, (leaveByDate.get(date) ?? 0) + (breakdown === 'full' ? 1 : 0.5));
      };
      for (const date of take(caseDef.unpaidLeaveDays ?? 0)) await writeLeave(date, 'full');
      for (const date of take(caseDef.unpaidHalfDays ?? 0)) await writeLeave(date, 'second_half');
    }
    const absent = new Set(take(caseDef.absentDays));
    const half = new Set(take(caseDef.halfDays));
    const short = new Set(take(caseDef.shortDays));
    const overtime = new Set(free.slice(0, caseDef.overtimeDays));

    await knex.transaction(async (trx) => {
      const old = await trx('attendances').where({ employee_id: employeeId }).whereBetween('attendance_date', [start, end]).pluck('id');
      if (old.length) await trx('attendance_activities').whereIn('attendance_id', old).delete();
      await trx('attendance_requests').where({ employee_id: employeeId }).whereBetween('attendance_date', [start, end]).delete();
      await trx('attendances').whereIn('id', old).delete();

      for (const date of workingDates) {
        const leaveShare = leaveByDate.get(date) ?? 0;
        if (leaveShare >= 1 || absent.has(date)) continue; // nobody there that day
        const minimum = leaveShare > 0 ? Math.round(shift.minimum / 2) : shift.minimum; // half a day of leave: the rest of the shift is worked
        const ratio = half.has(date) ? 0.6 : short.has(date) ? 0.75 : 1;
        const worked = Math.round(minimum * ratio);
        const extra = overtime.has(date) ? OVERTIME_MINUTES : 0;
        const firstIn = instantAt(date, shift.start);
        const lastOut = instantAt(date, clock(shift.start, worked + extra));
        const [row] = await trx('attendances').insert({
          employee_id: employeeId, attendance_date: date, shift_id: contract.shift_id, minimum_minutes: minimum, grace_minutes: graceRow?.grace_minutes ?? 0,
          first_in: firstIn, last_out: lastOut, worked_minutes: worked + extra, break_minutes: 0, late_minutes: 0, early_out_minutes: 0, short_minutes: Math.max(0, minimum - worked), overtime_minutes: extra,
          ot_status: extra ? 'approved' : 'none', approved_overtime_minutes: extra, clock_status: 'closed', is_validated: true, validated_at: knex.fn.now(), source: 'manual', notes: `${VALIDATION_NOTE} #${caseIndex}`,
        }).returning('id');
        await trx('attendance_activities').insert({ attendance_id: row.id, employee_id: employeeId, check_in_at: firstIn, check_out_at: lastOut, source: 'manual' });
        if (extra) {
          await trx('attendance_requests').insert({ employee_id: employeeId, attendance_date: date, kind: 'overtime', overtime_minutes: extra, description: 'Worked beyond the shift', status: 'approved' });
        }
      }
    });
  }
}
