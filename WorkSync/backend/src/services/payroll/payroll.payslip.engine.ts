import type { SalaryComponentCalcType, SalaryComponentKind } from '../../types/payroll/payroll.salaryComponent.types.js';
import type { Breakup } from './payroll.breakup.js';
import { computeComponentAmount, roundMoney } from './payroll.calculation.js';

/** The contract fields the loss-of-pay rule is worked out from. */
export interface EngineContract {
  deduct_leave_from_basic_pay: boolean;
  calculate_daily_leave_amount: boolean;
  deduction_for_one_leave_amount: number;
  daily_leave_amount_base: 'basic_pay' | 'gross_pay';
  daily_leave_amount_divisor: 'working_days' | 'calendar_days';
}

export interface EngineComponent { name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; value: number }

export interface EngineInput {
  contract: EngineContract;
  /** The month's fixed pay from the contract's basic and its salary structure (basic, allowances, deductions). */
  breakup: Breakup;
  calendarDays: number;
  /** Days of the month that are not weekly offs or holidays. */
  workingDays: number;
  /** Working days lost to unpaid leave or absence (a half day counts 0.5): taken off by the contract's own loss-of-pay rule. */
  lossOfPayDays: number;
  /** Calendar days the employee was employed in the month (a joiner's or leaver's month counts only the days inside the contract); the whole month when left out. Paid days = these less the days lost. */
  employedCalendarDays?: number;
  /** Working days before the employee joined, before the contract started or after it ended. Pay is simply not earned for them, whatever the contract's loss-of-pay rule says. */
  notEmployedDays: number;
  /** Approved overtime day by day, each with the hours of the shift that day was worked on (the day's own shift, so a request, rotation or roster is respected). */
  overtimeDays: OvertimeDay[];
  /** The hours of a typical working day of the month, only for the hourly rate shown on the payslip. */
  shiftHours: number;
  overtimeMultiplier: number;
}

export interface OvertimeDay { minutes: number; shiftHours: number }

/** `balancing` only exists on payslips made before pay was counted from the basic (their Special Allowance line). */
export type PayslipLineSource = 'basic' | 'component' | 'balancing' | 'overtime' | 'loss_of_pay';
export interface PayslipLine { kind: 'earning' | 'deduction'; source: PayslipLineSource; name: string; rule_text: string; amount: number }

export interface PayslipAmounts {
  lines: PayslipLine[];
  basic: number;
  allowances: number;
  overtime: number;
  gross: number;
  loss_of_pay: number;
  deductions: number;
  net: number;
  paid_days: number;
  hourly_rate: number;
}

const sum = (lines: PayslipLine[], source: PayslipLineSource, kind?: PayslipLine['kind']) =>
  roundMoney(lines.filter((line) => line.source === source && (!kind || line.kind === kind)).reduce((total, line) => total + line.amount, 0));
/**
 * Deductions can never take more than the pay that is left: each one is limited to what remains after the ones before it, so a payslip never has a negative net
 * (for example a month of full loss of pay still has its fixed deductions).
 */
function limitDeductions(deductions: PayslipLine[], available: number): PayslipLine[] {
  let remaining = Math.max(0, available);
  return deductions.map((line) => {
    const amount = Math.min(line.amount, remaining);
    remaining = roundMoney(remaining - amount);
    return amount < line.amount ? { ...line, amount, rule_text: `${line.rule_text} (limited to the pay left)` } : line;
  });
}
const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

/**
 * One month's pay for one employee, worked out only from what it is given (no database), so every rule can be tested with plain numbers.
 * The fixed pay (basic, allowances) and the employee deductions come from the breakup of the contract's basic; overtime is paid on the hourly rate
 * (basic ÷ working days ÷ shift hours) × the company multiplier; loss of pay is taken off per the contract's own rule. Each line is rounded once.
 */
export function computePayslip(input: EngineInput): PayslipAmounts {
  const { contract, breakup, calendarDays, workingDays, lossOfPayDays, notEmployedDays } = input;
  const basic = breakup.basic;
  const lines: PayslipLine[] = breakup.lines.filter((line) => line.kind === 'earning');

  const hourlyRate = workingDays > 0 && input.shiftHours > 0 ? basic / workingDays / input.shiftHours : 0;
  // Each overtime day is paid at the rate of the shift it was worked on (basic ÷ working days ÷ that shift's hours), so the rate follows the roster; the line is rounded once.
  const rated = workingDays > 0 ? input.overtimeDays.filter((day) => day.minutes > 0 && day.shiftHours > 0) : [];
  const overtimeHours = rated.reduce((total, day) => total + day.minutes / 60, 0);
  if (overtimeHours > 0) {
    const pay = rated.reduce((total, day) => total + (day.minutes / 60) * (basic / workingDays / day.shiftHours), 0);
    const amount = roundMoney(pay * input.overtimeMultiplier);
    lines.push({ kind: 'earning', source: 'overtime', name: 'Overtime', rule_text: `${roundMoney(overtimeHours)} h × ${roundMoney(pay / overtimeHours)} × ${input.overtimeMultiplier}`, amount });
  }

  const fixedGross = roundMoney(breakup.basic + breakup.allowances);
  const gross = roundMoney(lines.filter((line) => line.kind === 'earning').reduce((total, line) => total + line.amount, 0));

  // A month the contract covers only in part (joined on the 9th, ended on the 12th): the fixed pay is earned per working day inside the contract, whatever the loss-of-pay rule
  // below says (that rule is about leave and absence, so a contract that does not deduct leave must still not pay days nobody was employed).
  let notEmployedAmount = 0;
  if (notEmployedDays > 0 && workingDays > 0) {
    notEmployedAmount = Math.min(roundMoney((fixedGross / workingDays) * Math.min(notEmployedDays, workingDays)), gross);
    lines.push({ kind: 'deduction', source: 'loss_of_pay', name: 'Days outside the contract', rule_text: `${roundMoney(fixedGross)} fixed pay ÷ ${workingDays} working days × ${days(notEmployedDays)} before the contract started or after it ended`, amount: notEmployedAmount });
  }

  if (contract.deduct_leave_from_basic_pay && lossOfPayDays > 0) {
    let amount: number;
    let rule: string;
    if (contract.calculate_daily_leave_amount) {
      // Gross here is the fixed pay (basic + allowances): overtime does not raise what a missed day costs.
      const base = contract.daily_leave_amount_base === 'gross_pay' ? fixedGross : basic;
      const divisor = contract.daily_leave_amount_divisor === 'calendar_days' ? calendarDays : workingDays;
      amount = divisor > 0 ? (base / divisor) * lossOfPayDays : 0;
      const baseName = contract.daily_leave_amount_base === 'gross_pay' ? 'gross' : 'basic';
      rule = `${roundMoney(base)} ${baseName} ÷ ${divisor} ${contract.daily_leave_amount_divisor === 'calendar_days' ? 'calendar' : 'working'} days × ${days(lossOfPayDays)}`;
    } else {
      amount = contract.deduction_for_one_leave_amount * lossOfPayDays;
      rule = `${roundMoney(contract.deduction_for_one_leave_amount)} per day × ${days(lossOfPayDays)}`;
    }
    // Loss of pay can never take more than was earned.
    lines.push({ kind: 'deduction', source: 'loss_of_pay', name: 'Loss of Pay', rule_text: rule, amount: Math.min(roundMoney(amount), roundMoney(gross - notEmployedAmount)) });
  }

  const lossBeforeDeductions = sum(lines, 'loss_of_pay');
  lines.push(...limitDeductions(breakup.lines.filter((line) => line.kind === 'deduction'), roundMoney(gross - lossBeforeDeductions)));
  const loss = lossBeforeDeductions;
  const deductions = sum(lines, 'component', 'deduction');
  return {
    lines, basic, allowances: sum(lines, 'component', 'earning'), overtime: sum(lines, 'overtime'), gross, loss_of_pay: loss, deductions,
    net: roundMoney(gross - loss - deductions), paid_days: Math.max(0, (input.employedCalendarDays ?? calendarDays) - lossOfPayDays), hourly_rate: roundMoney(hourlyRate),
  };
}

export interface HourlyInput {
  /** Pay for one hour (the contract's hourly wage). */
  hourlyRate: number;
  components: EngineComponent[];
  calendarDays: number;
  /** Minutes worked on confirmed days, each day capped at what its shift expects (overtime is paid on its own). */
  regularMinutes: number;
  /** Minutes of paid leave, at the shift's hours for each day. */
  paidLeaveMinutes: number;
  approvedOvertimeMinutes: number;
  overtimeMultiplier: number;
}

const hoursText = (minutes: number) => `${roundMoney(minutes / 60)} h`;

/**
 * One month's pay of an hourly contract: the hours worked (and paid leave) × the hourly wage is the basic; allowances and deductions come from the structure on that basic;
 * overtime is approved hours × the hourly wage × the company multiplier. Unworked hours are simply not paid, so there is no loss-of-pay line.
 */
export function computeHourlyPayslip(input: HourlyInput): PayslipAmounts {
  const rate = input.hourlyRate;
  const lines: PayslipLine[] = [];
  const regular = roundMoney((input.regularMinutes / 60) * rate);
  const leave = roundMoney((input.paidLeaveMinutes / 60) * rate);
  lines.push({ kind: 'earning', source: 'basic', name: 'Hours Worked', rule_text: `${hoursText(input.regularMinutes)} × ${roundMoney(rate)}`, amount: regular });
  if (input.paidLeaveMinutes > 0) lines.push({ kind: 'earning', source: 'basic', name: 'Paid Leave', rule_text: `${hoursText(input.paidLeaveMinutes)} × ${roundMoney(rate)}`, amount: leave });
  const basic = roundMoney(regular + leave);

  for (const component of input.components) {
    const amount = computeComponentAmount(basic, component.calc_type, component.value);
    const rule = component.calc_type === 'fixed' ? 'Fixed amount' : `${component.value}% of basic`;
    lines.push({ kind: component.kind === 'allowance' ? 'earning' : 'deduction', source: 'component', name: component.name, rule_text: rule, amount });
  }
  if (input.approvedOvertimeMinutes > 0) {
    const amount = roundMoney((input.approvedOvertimeMinutes / 60) * rate * input.overtimeMultiplier);
    lines.push({ kind: 'earning', source: 'overtime', name: 'Overtime', rule_text: `${hoursText(input.approvedOvertimeMinutes)} × ${roundMoney(rate)} × ${input.overtimeMultiplier}`, amount });
  }
  const gross = roundMoney(lines.filter((line) => line.kind === 'earning').reduce((total, line) => total + line.amount, 0));
  const limited = [...lines.filter((line) => line.kind === 'earning'), ...limitDeductions(lines.filter((line) => line.kind === 'deduction'), gross)];
  lines.length = 0;
  lines.push(...limited);
  const deductions = sum(lines, 'component', 'deduction');
  return {
    lines, basic, allowances: sum(lines, 'component', 'earning'), overtime: sum(lines, 'overtime'), gross, loss_of_pay: 0, deductions,
    net: roundMoney(gross - deductions), paid_days: 0, hourly_rate: roundMoney(rate),
  };
}
