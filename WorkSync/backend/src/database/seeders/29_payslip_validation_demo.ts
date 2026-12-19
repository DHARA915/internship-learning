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
/** Marks the paid Annual Leave requests this seeder wrote (their days are taken off the balance and put back when the reset removes them). */
export const VALIDATION_PAID_LEAVE_NOTE = 'Payslip validation demo: paid leave';
export const caseOfNote = (notes: string) => Number(notes.split('#')[1]);

/** Removes the leave this seeder wrote; paid leave gives its days back to the balance and its ledger rows go with it. */
export async function removeValidationLeave(knex: Knex): Promise<void> {
  const paid = await knex('leave_requests').where({ description: VALIDATION_PAID_LEAVE_NOTE }).select('id', 'employee_id', 'leave_type_id', 'days');
  for (const request of paid) {
    // Only leave inside the balance's cycle was taken off it (and has a ledger row); older leave never touched the balance.
    const ledgerRows = await knex('leave_ledger').where({ request_id: request.id }).delete();
    if (ledgerRows > 0) await knex('leave_balances').where({ employee_id: request.employee_id, leave_type_id: request.leave_type_id }).decrement('used_days', Number(request.days));
  }
  await knex('leave_requests').whereIn('description', [VALIDATION_LEAVE_NOTE, VALIDATION_PAID_LEAVE_NOTE]).delete();
}

/** What each chosen employee's month is shaped to show: days with no attendance, half days, approved overtime (days of 90 minutes) and short hourly days. */
export interface ValidationCase {
  label: string; absentDays: number; halfDays: number; overtimeDays: number; shortDays: number;
  /** Whole days and half days of approved Unpaid Leave written for the month (they count as loss of pay, not as absent). */
  unpaidLeaveDays?: number; unpaidHalfDays?: number;
  /** Whole days and half days of approved paid leave (Annual Leave, taken off the balance): they are neither absent nor lost pay. */
  paidLeaveDays?: number; paidHalfDays?: number;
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
  { label: 'Three days of approved paid leave', absentDays: 0, halfDays: 0, overtimeDays: 0, shortDays: 0, paidLeaveDays: 3 },
  { label: 'Paid leave, half day of paid leave and an absent day', absentDays: 1, halfDays: 0, overtimeDays: 1, shortDays: 0, paidLeaveDays: 2, paidHalfDays: 1 },
  { label: 'Hourly: short days, absent days, overtime', absentDays: 2, halfDays: 0, overtimeDays: 2, shortDays: 3 },
];
const OVERTIME_MINUTES = 90;
const DEFAULT_SHIFT = { start: '09:00', minimum: 480 };

/** How many finished months get validation days: the last twelve, a year of history. */
const MONTHS_BACK = 12;
const monthOf = (offset: number) => {
  const today = new Date();
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - offset, 1)).toISOString().slice(0, 7);
};
/** The finished months that get validation days, newest first. */
export const validationMonths = () => Array.from({ length: MONTHS_BACK }, (_unused, index) => monthOf(index + 1));

/**
 * Attendance, approved overtime and approved leave for the last twelve finished months, so payslips can be checked by hand (development only).
 * Each person gets a clean month shaped by their case: some working days have no attendance (absent), some are half days, some carry approved overtime,
 * some are covered by approved paid or unpaid leave, and an hourly employee also gets short days. Their other approved leave is respected (no attendance on a
 * leave day), so the payslip's loss of pay is absent + half days + unpaid leave (+ days outside the contract) and its overtime is exactly the approved minutes.
 * The last month shapes only a few people (everyone else keeps the attendance the Attendance demo wrote); the months before it have no other attendance,
 * so every person with a contract in them gets a month, and a contract that covers only part of a month gets days only inside it.
 * Written once: it does nothing when its days already exist.
 */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('attendances').where('notes', 'like', `${VALIDATION_NOTE}%`).first('id')) return;
  await removeValidationLeave(knex);
  const [weeklyOffs, holidays] = await Promise.all([leaveAttendanceRepository.weeklyOffs(), leaveAttendanceRepository.holidaysForAll()]);
  const paidType = await knex('leave_types').where({ payment: 'paid' }).orderBy('id').first('id');
  const unpaidType = await knex('leave_types').where({ payment: 'unpaid' }).first('id');
  const monthlyCases = VALIDATION_CASES.length - 1; // the last case is the hourly one

  for (const [monthIndex, month] of validationMonths().entries()) {
    const { start, end } = monthRange(month);
    const contracts = await knex('employee_contracts as c').join('employees as e', 'e.id', 'c.employee_id').where('e.is_active', true)
      .whereIn('c.contract_status', ['active', 'expired', 'terminated']).andWhere('c.contract_start_date', '<=', end)
      .andWhere((inner) => inner.whereNull('c.contract_end_date').orWhere('c.contract_end_date', '>=', start))
      .leftJoin('employee_work_info as w', 'w.employee_id', 'c.employee_id')
      .orderBy('c.employee_id').select('c.employee_id', 'c.wage_type', 'w.shift_id as shift_id', 'c.contract_start_date', 'c.contract_end_date');
    const seen = new Set<number>();
    const dayContracts = contracts.filter((contract) => !seen.has(contract.employee_id as number) && seen.add(contract.employee_id as number));
    const covers = (contract: { contract_start_date: Date | string; contract_end_date: Date | string | null }) => {
      const from = new Date(contract.contract_start_date).toISOString().slice(0, 10);
      const to = contract.contract_end_date ? new Date(contract.contract_end_date).toISOString().slice(0, 10) : null;
      return from <= start && (to === null || to >= end);
    };
    const lastMonth = monthIndex === 0;
    // In the last month, people who already have attendance keep it (beyond the first few shaped ones); people with none at all get a month too, or their payslip would be a month of absence.
    const hasDays = new Set<number>(lastMonth ? await knex('attendances').whereBetween('attendance_date', [start, end]).distinct('employee_id').pluck('employee_id') : []);
    const pick = (list: typeof dayContracts, limit: number) => list.filter((contract) => !lastMonth || covers(contract)).filter((contract, index) => !lastMonth || index < limit || !hasDays.has(contract.employee_id as number));
    const hourly = pick(dayContracts.filter((contract) => contract.wage_type === 'hourly'), 1);
    const monthly = pick(dayContracts.filter((contract) => contract.wage_type === 'monthly'), monthlyCases);
    // Later months start their rotation of cases further along, so one person meets a different case every month.
    const chosen = [
      ...monthly.map((contract, index) => ({ contract, caseIndex: (index + monthIndex * 3) % monthlyCases })),
      ...hourly.map((contract) => ({ contract, caseIndex: VALIDATION_CASES.length - 1 })),
    ];
    const dates = eachDate(start, end);

    for (const { contract, caseIndex } of chosen) {
      const caseDef = VALIDATION_CASES[caseIndex]!;
      const employeeId = contract.employee_id as number;
      const companyId = (await knex('employee_work_info').where({ employee_id: employeeId }).first('company_id'))?.company_id ?? null;
      const offs = weeklyOffs.filter((rule) => rule.company_id === null || rule.company_id === companyId);
      const companyHolidays = holidays.filter((holiday) => holiday.company_id === null || holiday.company_id === companyId);
      const contractFrom = new Date(contract.contract_start_date).toISOString().slice(0, 10);
      const contractTo = contract.contract_end_date ? new Date(contract.contract_end_date).toISOString().slice(0, 10) : null;
      // Only the days inside the contract get attendance; the rest of a part month is "not employed" on the payslip.
      const workingDates = dates.filter((date) => date >= contractFrom && (contractTo === null || date <= contractTo) && !isWeeklyOff(date, offs) && !companyHolidays.some((holiday) => isHolidayOn(date, holiday)));
      const leave = await leaveAttendanceService.daysBetween(start, end, { employeeIds: [employeeId] });
      const leaveByDate = new Map<string, number>();
      for (const entry of leave) leaveByDate.set(entry.date, (leaveByDate.get(entry.date) ?? 0) + (entry.part === 'full' ? 1 : 0.5));
      const shiftRow = contract.shift_id ? await knex('shift_schedules').where({ shift_id: contract.shift_id }).orderBy('minimum_working_minutes', 'desc')
        .first(knex.raw("to_char(start_time, 'HH24:MI') as start_time"), 'minimum_working_minutes', 'is_night_shift') : undefined;
      const shift = shiftRow?.minimum_working_minutes > 0 ? { start: shiftRow.start_time as string, minimum: shiftRow.minimum_working_minutes as number } : DEFAULT_SHIFT;
      const graceRow = contract.shift_id ? await knex('shifts').where({ id: contract.shift_id }).first('grace_minutes') : undefined;

      // Days without leave are the ones that can be absent, half, short or carry overtime; the rest are plain full days.
      const free = workingDates.filter((date) => !leaveByDate.has(date));
      const take = (count: number) => (count > 0 ? free.splice(Math.max(0, free.length - count), count) : []);
      // Approved leave is written first (the days it covers are skipped below, like any leave day).
      const writeLeave = async (typeId: number, note: string, date: string, breakdown: 'full' | 'second_half') => {
        const days = breakdown === 'full' ? 1 : 0.5;
        const [request] = await knex('leave_requests').insert({
          employee_id: employeeId, leave_type_id: typeId, start_date: date, end_date: date, start_breakdown: breakdown, end_breakdown: breakdown,
          days, description: note, status: 'approved', decided_at: knex.fn.now(),
        }).returning('id');
        leaveByDate.set(date, (leaveByDate.get(date) ?? 0) + days);
        return { id: request.id as number, days };
      };
      if (unpaidType) {
        for (const date of take(caseDef.unpaidLeaveDays ?? 0)) await writeLeave(unpaidType.id, VALIDATION_LEAVE_NOTE, date, 'full');
        for (const date of take(caseDef.unpaidHalfDays ?? 0)) await writeLeave(unpaidType.id, VALIDATION_LEAVE_NOTE, date, 'second_half');
      }
      if (paidType && (caseDef.paidLeaveDays || caseDef.paidHalfDays)) {
        const balance = await knex('leave_balances').where({ employee_id: employeeId, leave_type_id: paidType.id }).first('id', 'assigned_days', 'carryforward_days', 'used_days', 'cycle_start');
        // A balance counts the leave of its own cycle: leave taken before it began (the previous year) is written without touching it.
        const cycleStart = balance ? new Date(balance.cycle_start).toISOString().slice(0, 10) : '';
        const inCycle = !!balance && start >= cycleStart;
        let available = balance ? Number(balance.assigned_days) + Number(balance.carryforward_days) - Number(balance.used_days) : 0;
        const paidDates = [...take(caseDef.paidLeaveDays ?? 0).map((date) => ({ date, breakdown: 'full' as const })), ...take(caseDef.paidHalfDays ?? 0).map((date) => ({ date, breakdown: 'second_half' as const }))];
        for (const { date, breakdown } of paidDates) {
          const days = breakdown === 'full' ? 1 : 0.5;
          if (!balance || (inCycle && available < days)) { free.push(date); continue; } // no balance left: that day is simply worked
          const request = await writeLeave(paidType.id, VALIDATION_PAID_LEAVE_NOTE, date, breakdown);
          if (!inCycle) continue;
          available -= days;
          await knex('leave_balances').where({ id: balance.id }).increment('used_days', days);
          await knex('leave_ledger').insert({ balance_id: balance.id, change_days: -days, reason: 'used', balance_after: available, note: 'Payslip validation demo', request_id: request.id });
        }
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
          const lastOut = new Date(firstIn.getTime() + (worked + extra) * 60000); // a night shift ends the next morning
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
}
