import { companyToday } from '../../utils/companyTime.js';
import { dayCredit } from '../../utils/attendanceEngine.js';
import { addDays, eachDate, isHolidayOn, isWeeklyOff, monthRange } from '../../utils/leaveCalendar.js';
import { leaveAttendanceRepository } from '../../repositories/leave/leave.attendance.repository.js';
import { payslipSourceRepository as source } from '../../repositories/payroll/payroll.payslipSource.repository.js';
import { payrollSettingRepository } from '../../repositories/payroll/payroll.setting.repository.js';
import { salaryStructureRepository } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { attendanceOvertimeService } from '../attendance/attendance.overtime.service.js';
import { leaveAttendanceService } from '../leave/leave.attendance.service.js';
import { computeBreakup } from './payroll.breakup.js';
import { computeHourlyPayslip, computePayslip, type PayslipAmounts } from './payroll.payslip.engine.js';

/** Used when the contract's shift states no working hours. */
export const DEFAULT_SHIFT_HOURS = 8;
const CREDIT_ABSENT_SHARE = { absent: 1, half: 0.5, full: 0 } as const;


export interface PayslipDays {
  calendar: number; working: number; not_employed: number; unpaid_leave: number; absent: number; loss_of_pay: number; paid: number; overtime_minutes: number;
  /** How the days the employee was employed in this month were spent (a joiner's or leaver's month counts only the days inside the contract): working days, and of them present, absent, on paid and on unpaid leave; plus the weekly offs and holidays. Shown in the Generate preview. */
  employed_working: number; present: number; paid_leave: number; week_off: number; holiday: number;
  /** Hourly contracts only (0 for monthly): the hours behind the pay and the hours not paid. */
  worked_minutes: number; paid_leave_minutes: number; expected_minutes: number; lost_minutes: number; short_minutes: number;
}
/** How one employee's month went, over the days inside their contract (the Generate preview shows it even for a month that cannot be paid yet). Overtime is in minutes. */
export interface MonthSummary { present: number; absent: number; paid_leave: number; unpaid_leave: number; week_off: number; holiday: number; working: number; paid: number; overtime_minutes: number }
export type PayslipCalculation =
  | { ok: true; employee_id: number; month: string; contract_id: number; contract_name: string; wage_type: 'monthly' | 'hourly'; structure_id: number | null; days: PayslipDays; amounts: PayslipAmounts }
  /** `summary` is there when the month's days could be counted although it cannot be paid yet (for example unconfirmed attendance). */
  | { ok: false; employee_id: number; month: string; reason: string; summary?: MonthSummary };

/** The hours behind an hourly payslip, day by day over the working days the contract covers. */
function hourlyHours(input: {
  workingDates: string[]; contract: { contract_start_date: string }; contractEnd: string;
  attendanceByDate: Map<string, { is_validated: boolean; worked_minutes: number; minimum_minutes: number; approved_overtime_minutes: number }>;
  leaveByDate: Map<string, { payment: 'paid' | 'unpaid'; part: 'full' | 'first_half' | 'second_half' }[]>;
  /** Minutes a working day is expected to last on that date: the shift the day was (or would be) worked on. */
  dayMinutes: (date: string) => number;
}) {
  const share = (entries: { part: string }[]) => entries.reduce((total, entry) => total + (entry.part === 'full' ? 1 : 0.5), 0);
  let regular = 0; let paidLeave = 0; let expected = 0; let lost = 0; let absentMinutes = 0; let unpaidMinutes = 0; let paidDays = 0; let absentDays = 0;
  for (const date of input.workingDates) {
    if (date < input.contract.contract_start_date || date > input.contractEnd) continue;
    const leave = input.leaveByDate.get(date) ?? [];
    const paidShare = Math.min(1, share(leave.filter((entry) => entry.payment === 'paid')));
    const unpaidShare = Math.min(1 - paidShare, share(leave.filter((entry) => entry.payment === 'unpaid')));
    const attendance = input.attendanceByDate.get(date);
    // A shift with a minimum caps the day: time beyond it is overtime and is paid on its own. Without a minimum, the approved overtime is taken out so it is not paid twice.
    const dayRegular = attendance ? (attendance.minimum_minutes > 0 ? Math.min(attendance.worked_minutes, attendance.minimum_minutes) : Math.max(0, attendance.worked_minutes - attendance.approved_overtime_minutes)) : 0;
    const shiftMinutes = input.dayMinutes(date);
    const dayLeave = paidShare * shiftMinutes;
    regular += dayRegular; paidLeave += dayLeave; expected += shiftMinutes;
    lost += Math.max(0, shiftMinutes - dayRegular - dayLeave);
    if (!attendance) { absentMinutes += Math.max(0, 1 - paidShare - unpaidShare) * shiftMinutes; absentDays += Math.max(0, 1 - paidShare - unpaidShare); }
    unpaidMinutes += unpaidShare * shiftMinutes;
    if (dayRegular > 0 || dayLeave > 0) paidDays += 1;
  }
  const rounded = (minutes: number) => Math.round(minutes);
  return { regular: rounded(regular), paidLeave: rounded(paidLeave), expected: rounded(expected), lost: rounded(lost), short: rounded(Math.max(0, lost - absentMinutes - unpaidMinutes)), paidDays, absentDays };
}

/** Says why a month has no contract: never made, still a Draft, or made for other months (with their dates), so the person knows what to fix. */
async function noContractReason(employeeId: number, month: string, start: string, end: string): Promise<string> {
  const [contracts, joined] = await Promise.all([source.contractsOf(employeeId), source.joiningDate(employeeId)]);
  if (joined && joined > end) return `The employee joined on ${joined}, after ${month}, so there is no contract for this month.`;
  const period = (contract: (typeof contracts)[number]) => `${contract.contract_start_date} to ${contract.contract_end_date ?? 'no end date'}`;
  if (!contracts.length) return `No contract for ${month}: this employee has no contract yet. Create one in Payroll → Contracts, starting on or after the joining date.`;
  const covering = contracts.find((contract) => contract.contract_start_date <= end && (contract.contract_end_date === null || contract.contract_end_date >= start));
  if (covering) return `No contract for ${month}: "${covering.contract_name}" (${period(covering)}) covers it but is ${covering.contract_status}. Make it Active in Payroll → Contracts.`;
  return `No contract for ${month}: ${contracts.slice(0, 3).map((contract) => `"${contract.contract_name}" runs ${period(contract)}`).join('; ')}. Add or extend a contract that covers ${month} in Payroll → Contracts.`;
}

const skip = (employeeId: number, month: string, reason: string): Extract<PayslipCalculation, { ok: false }> => ({ ok: false, employee_id: employeeId, month, reason });

/**
 * Works out one employee's payslip for a finished month from the database: the contract that covers it, the working calendar, confirmed attendance,
 * approved leave and approved overtime. It returns a reason instead of numbers when the month cannot be paid yet (so nothing is ever guessed).
 * `today` is a parameter so "finished month" can be tested.
 */
export async function calculatePayslip(employeeId: number, month: string, today: string = companyToday()): Promise<PayslipCalculation> {
  const { start, end } = monthRange(month);
  if (end >= today) return skip(employeeId, month, `${month} is not finished yet. Payslips are made after the month ends.`);

  const contract = await source.contractForMonth(employeeId, start, end);
  if (!contract) return skip(employeeId, month, await noContractReason(employeeId, month, start, end));
  const joined = await source.joiningDate(employeeId);
  if (joined && joined > end) return skip(employeeId, month, `The employee joined on ${joined}, after ${month}, so there is nothing to pay for this month.`);

  const [joiningDate, companyId, weeklyOffs, holidays, attendance, leave, settings] = await Promise.all([
    source.joiningDate(employeeId), source.companyOf(employeeId), leaveAttendanceRepository.weeklyOffs(), leaveAttendanceRepository.holidaysForAll(), source.attendanceDays(employeeId, start, end),
    leaveAttendanceService.daysBetween(start, end, { employeeIds: [employeeId] }), payrollSettingRepository.get(),
  ]);
  const offs = weeklyOffs.filter((rule) => rule.company_id === null || rule.company_id === companyId);
  const companyHolidays = holidays.filter((holiday) => holiday.company_id === null || holiday.company_id === companyId);
  const dates = eachDate(start, end);
  const workingDates = dates.filter((date) => !isWeeklyOff(date, offs) && !companyHolidays.some((holiday) => isHolidayOn(date, holiday)));

  // A contract may start and end on any day. The first and last month are paid per working day inside it: the days before it starts, after it ends, or before the employee joined count as days not employed and earn nothing.
  const employedFrom = joiningDate && joiningDate > contract.contract_start_date ? joiningDate : contract.contract_start_date;
  const contractEnd = contract.contract_end_date ?? addDays(end, 1);
  const attendanceByDate = new Map(attendance.map((day) => [day.date, day]));
  // The shift is the employee's, not the contract's: each attendance day carries the shift it was worked on (roster, request, rotation or regular). A day without one (leave, absent) uses the month's longest shift, else 8 h.
  const longestShift = Math.max(0, ...attendance.map((day) => day.minimum_minutes));
  const fallbackMinutes = longestShift > 0 ? longestShift : DEFAULT_SHIFT_HOURS * 60;
  const minutesOf = (day: { minimum_minutes: number } | undefined) => (day && day.minimum_minutes > 0 ? day.minimum_minutes : fallbackMinutes);
  const leaveByDate = new Map<string, typeof leave>();
  for (const entry of leave) leaveByDate.set(entry.date, [...(leaveByDate.get(entry.date) ?? []), entry]);

  let notEmployed = 0; let unpaidLeave = 0; let absent = 0; let unconfirmed = 0;
  for (const date of workingDates) {
    if (date < employedFrom || date > contractEnd) { notEmployed += 1; continue; }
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
  // How the employed days were spent. Present is what is left of the working days once leave and absence are taken out, so the four always add up to the working days.
  const employedDates = dates.filter((date) => date >= employedFrom && date <= contractEnd);
  const employedWorking = workingDates.filter((date) => date >= employedFrom && date <= contractEnd);
  const weekOff = employedDates.filter((date) => isWeeklyOff(date, offs)).length;
  const holidayDays = employedDates.filter((date) => !isWeeklyOff(date, offs) && companyHolidays.some((holiday) => isHolidayOn(date, holiday))).length;
  const leaveShareOf = (payment: 'paid' | 'unpaid') => employedWorking.reduce((total, date) => total + Math.min(1, (leaveByDate.get(date) ?? []).filter((entry) => entry.payment === payment).reduce((sum, entry) => sum + (entry.part === 'full' ? 1 : 0.5), 0)), 0);
  const paidLeaveDays = leaveShareOf('paid');
  const spent = (absentDays: number) => ({ employed_working: employedWorking.length, present: Math.max(0, employedWorking.length - paidLeaveDays - unpaidLeave - absentDays), paid_leave: paidLeaveDays, week_off: weekOff, holiday: holidayDays });

  const overtimeOnly = (await attendanceOvertimeService.approvedMinutes(start, end, [employeeId])).get(employeeId) ?? 0;
  // The same counts for a month that cannot be paid yet: days not confirmed are neither present nor paid, and the reason says so.
  const summary: MonthSummary = {
    present: Math.max(0, employedWorking.length - paidLeaveDays - unpaidLeave - absent - unconfirmed), absent, paid_leave: paidLeaveDays, unpaid_leave: unpaidLeave, week_off: weekOff, holiday: holidayDays,
    working: employedWorking.length, paid: Math.max(0, employedDates.length - unpaidLeave - absent - unconfirmed), overtime_minutes: overtimeOnly,
  };
  if (unconfirmed > 0) {
    return { ...skip(employeeId, month, `${unconfirmed} attendance ${unconfirmed === 1 ? 'day is' : 'days are'} not confirmed yet. Confirm ${unconfirmed === 1 ? 'it' : 'them'} in Attendances first, so pay is not worked out from a guess.`), summary };
  }

  if (contract.wage_type === 'hourly') {
    const hours = hourlyHours({ workingDates, contract: { contract_start_date: employedFrom }, contractEnd, attendanceByDate, leaveByDate, dayMinutes: (date) => minutesOf(attendanceByDate.get(date)) });
    const structureLines = contract.salary_structure_id ? await salaryStructureRepository.lines([contract.salary_structure_id]) : [];
    const amounts = computeHourlyPayslip({
      hourlyRate: contract.hourly_wage ?? contract.wage, components: structureLines.map((line) => ({ name: line.name, kind: line.kind, calc_type: line.calc_type, value: line.value })),
      calendarDays: dates.length, regularMinutes: hours.regular, paidLeaveMinutes: hours.paidLeave, approvedOvertimeMinutes: overtimeOnly, overtimeMultiplier: settings.overtime_multiplier,
    });
    const paidDays = hours.paidDays;
    return {
      ok: true, employee_id: employeeId, month, contract_id: contract.id, contract_name: contract.contract_name, wage_type: 'hourly', structure_id: contract.salary_structure_id,
      amounts: { ...amounts, paid_days: paidDays },
      days: {
        ...spent(hours.absentDays),
        calendar: dates.length, working: workingDates.length, not_employed: notEmployed, unpaid_leave: unpaidLeave, absent: hours.absentDays, loss_of_pay: unpaidLeave + hours.absentDays, paid: paidDays, overtime_minutes: overtimeOnly,
        worked_minutes: hours.regular, paid_leave_minutes: hours.paidLeave, expected_minutes: hours.expected, lost_minutes: hours.lost, short_minutes: hours.short,
      },
    };
  }

  const lossOfPayDays = unpaidLeave + absent;
  const overtimeMinutes = overtimeOnly;
  if (contract.salary_structure_id === null || contract.annual_basic === null) return skip(employeeId, month, 'The contract has no annual basic salary or salary structure. Edit it in Payroll → Contracts.');
  const breakup = computeBreakup({
    monthlyBasic: contract.annual_basic / 12,
    components: (await salaryStructureRepository.lines([contract.salary_structure_id])).map((line) => ({ name: line.name, kind: line.kind, calc_type: line.calc_type, value: line.value })),
  });
  const amounts = computePayslip({
    contract, breakup, calendarDays: dates.length, workingDays: workingDates.length, lossOfPayDays, notEmployedDays: notEmployed, employedCalendarDays: employedDates.length, overtimeDays: attendance.filter((day) => day.approved_overtime_minutes > 0).map((day) => ({ minutes: day.approved_overtime_minutes, shiftHours: minutesOf(day) / 60 })),
    shiftHours: fallbackMinutes / 60, overtimeMultiplier: settings.overtime_multiplier,
  });
  return {
    ok: true, employee_id: employeeId, month, contract_id: contract.id, contract_name: contract.contract_name, wage_type: 'monthly', structure_id: contract.salary_structure_id, amounts,
    days: { ...spent(absent), calendar: dates.length, working: workingDates.length, not_employed: notEmployed, unpaid_leave: unpaidLeave, absent, loss_of_pay: lossOfPayDays, paid: amounts.paid_days, overtime_minutes: overtimeMinutes,
      worked_minutes: 0, paid_leave_minutes: 0, expected_minutes: 0, lost_minutes: 0, short_minutes: 0 },
  };
}
