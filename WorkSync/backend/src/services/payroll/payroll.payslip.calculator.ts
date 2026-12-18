import { dayCredit } from '../../utils/attendanceEngine.js';
import { addDays, eachDate, isHolidayOn, isWeeklyOff, monthRange } from '../../utils/leaveCalendar.js';
import { leaveAttendanceRepository } from '../../repositories/leave/leave.attendance.repository.js';
import { payslipSourceRepository as source } from '../../repositories/payroll/payroll.payslipSource.repository.js';
import { payrollSettingRepository } from '../../repositories/payroll/payroll.setting.repository.js';
import { salaryStructureRepository } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { attendanceOvertimeService } from '../attendance/attendance.overtime.service.js';
import { leaveAttendanceService } from '../leave/leave.attendance.service.js';
import { computePayslip, type PayslipAmounts } from './payroll.payslip.engine.js';

/** Used when the contract's shift states no working hours. */
export const DEFAULT_SHIFT_HOURS = 8;
const CREDIT_ABSENT_SHARE = { absent: 1, half: 0.5, full: 0 } as const;

export interface PayslipDays {
  calendar: number; working: number; not_employed: number; unpaid_leave: number; absent: number; loss_of_pay: number; paid: number; overtime_minutes: number;
}
export type PayslipCalculation =
  | { ok: true; employee_id: number; month: string; contract_id: number; contract_name: string; structure_id: number | null; days: PayslipDays; amounts: PayslipAmounts }
  | { ok: false; employee_id: number; month: string; reason: string };

const skip = (employeeId: number, month: string, reason: string): PayslipCalculation => ({ ok: false, employee_id: employeeId, month, reason });

/**
 * Works out one employee's payslip for a finished month from the database: the contract that covers it, the working calendar, confirmed attendance,
 * approved leave and approved overtime. It returns a reason instead of numbers when the month cannot be paid yet (so nothing is ever guessed).
 * `today` is a parameter so "finished month" can be tested.
 */
export async function calculatePayslip(employeeId: number, month: string, today: string = new Date().toISOString().slice(0, 10)): Promise<PayslipCalculation> {
  const { start, end } = monthRange(month);
  if (end >= today) return skip(employeeId, month, `${month} is not finished yet. Payslips are made after the month ends.`);

  const contract = await source.contractForMonth(employeeId, start, end);
  if (!contract) return skip(employeeId, month, 'No active, expired or terminated contract covers this month.');
  if (contract.wage_type !== 'monthly' || contract.pay_frequency !== 'monthly') {
    return skip(employeeId, month, `"${contract.contract_name}" is not a monthly contract. Payslips cover monthly wage and monthly pay frequency for now.`);
  }

  const [companyId, weeklyOffs, holidays, attendance, leave, settings, shiftMinutes] = await Promise.all([
    source.companyOf(employeeId), leaveAttendanceRepository.weeklyOffs(), leaveAttendanceRepository.holidaysForAll(), source.attendanceDays(employeeId, start, end),
    leaveAttendanceService.daysBetween(start, end, { employeeIds: [employeeId] }), payrollSettingRepository.get(),
    contract.shift_id ? source.shiftMinimumMinutes(contract.shift_id) : Promise.resolve(0),
  ]);
  const offs = weeklyOffs.filter((rule) => rule.company_id === null || rule.company_id === companyId);
  const companyHolidays = holidays.filter((holiday) => holiday.company_id === null || holiday.company_id === companyId);
  const dates = eachDate(start, end);
  const workingDates = dates.filter((date) => !isWeeklyOff(date, offs) && !companyHolidays.some((holiday) => isHolidayOn(date, holiday)));

  const contractEnd = contract.contract_end_date ?? addDays(end, 1);
  const attendanceByDate = new Map(attendance.map((day) => [day.date, day]));
  const leaveByDate = new Map<string, typeof leave>();
  for (const entry of leave) leaveByDate.set(entry.date, [...(leaveByDate.get(entry.date) ?? []), entry]);

  let notEmployed = 0; let unpaidLeave = 0; let absent = 0; let unconfirmed = 0;
  for (const date of workingDates) {
    if (date < contract.contract_start_date || date > contractEnd) { notEmployed += 1; continue; }
    const leaveToday = leaveByDate.get(date) ?? [];
    const leaveShare = Math.min(1, leaveToday.reduce((total, entry) => total + (entry.part === 'full' ? 1 : 0.5), 0));
    unpaidLeave += leaveToday.filter((entry) => entry.payment === 'unpaid').reduce((total, entry) => total + (entry.part === 'full' ? 1 : 0.5), 0);
    const remaining = 1 - leaveShare;
    if (remaining <= 0) continue;
    const day = attendanceByDate.get(date);
    if (!day) { absent += remaining; continue; }
    if (!day.is_validated) { unconfirmed += 1; continue; }
    const credit = dayCredit(day.worked_minutes, day.minimum_minutes, day.grace_minutes);
    // A shift with no minimum cannot judge the day: being there counts as present.
    if (credit) absent += remaining * CREDIT_ABSENT_SHARE[credit];
  }
  if (unconfirmed > 0) {
    return skip(employeeId, month, `${unconfirmed} attendance ${unconfirmed === 1 ? 'day is' : 'days are'} not confirmed yet. Confirm ${unconfirmed === 1 ? 'it' : 'them'} in Attendances first, so pay is not worked out from a guess.`);
  }

  const lossOfPayDays = notEmployed + unpaidLeave + absent;
  const overtimeMinutes = (await attendanceOvertimeService.approvedMinutes(start, end, [employeeId])).get(employeeId) ?? 0;
  const components = contract.salary_structure_id
    ? (await salaryStructureRepository.lines([contract.salary_structure_id])).map((line) => ({ name: line.name, kind: line.kind, calc_type: line.calc_type, value: line.value }))
    : [];
  const amounts = computePayslip({
    contract, components, calendarDays: dates.length, workingDays: workingDates.length, lossOfPayDays, approvedOvertimeMinutes: overtimeMinutes,
    shiftHours: shiftMinutes > 0 ? shiftMinutes / 60 : DEFAULT_SHIFT_HOURS, overtimeMultiplier: settings.overtime_multiplier,
  });
  return {
    ok: true, employee_id: employeeId, month, contract_id: contract.id, contract_name: contract.contract_name, structure_id: contract.salary_structure_id, amounts,
    days: { calendar: dates.length, working: workingDates.length, not_employed: notEmployed, unpaid_leave: unpaidLeave, absent, loss_of_pay: lossOfPayDays, paid: amounts.paid_days, overtime_minutes: overtimeMinutes },
  };
}
