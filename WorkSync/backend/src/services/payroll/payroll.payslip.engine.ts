import type { SalaryComponentCalcType, SalaryComponentKind } from '../../types/payroll/payroll.salaryComponent.types.js';
import { computeComponentAmount, roundMoney } from './payroll.calculation.js';

/** The contract fields a payslip is worked out from. */
export interface EngineContract {
  wage: number;
  monthly_ctc: number | null;
  deduct_leave_from_basic_pay: boolean;
  calculate_daily_leave_amount: boolean;
  deduction_for_one_leave_amount: number;
  daily_leave_amount_base: 'basic_pay' | 'gross_pay' | 'monthly_ctc';
  daily_leave_amount_divisor: 'working_days' | 'calendar_days';
}

export interface EngineComponent { name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; value: number }

export interface EngineInput {
  contract: EngineContract;
  components: EngineComponent[];
  calendarDays: number;
  /** Days of the month that are not weekly offs or holidays. */
  workingDays: number;
  /** Working days lost: outside the contract, unpaid leave, absent (a half day counts 0.5). */
  lossOfPayDays: number;
  approvedOvertimeMinutes: number;
  /** Hours the contract's shift expects per working day (the hourly rate divides by it). */
  shiftHours: number;
  overtimeMultiplier: number;
}

export type PayslipLineSource = 'basic' | 'component' | 'overtime' | 'loss_of_pay';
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
const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

/**
 * One month's pay for one employee, worked out only from what it is given (no database), so every rule can be tested with plain numbers.
 * Basic is the contract wage in full; allowances and deductions come from its structure on that basic; overtime is paid on the hourly rate
 * (basic ÷ working days ÷ shift hours) × the company multiplier; loss of pay is taken off per the contract's own rule. Each line is rounded once.
 */
export function computePayslip(input: EngineInput): PayslipAmounts {
  const { contract, calendarDays, workingDays, lossOfPayDays } = input;
  const basic = roundMoney(contract.wage);
  const lines: PayslipLine[] = [{ kind: 'earning', source: 'basic', name: 'Basic Pay', rule_text: 'Contract wage', amount: basic }];

  for (const component of input.components) {
    const amount = computeComponentAmount(basic, component.calc_type, component.value);
    const rule = component.calc_type === 'fixed' ? 'Fixed amount' : `${component.value}% of basic`;
    lines.push({ kind: component.kind === 'allowance' ? 'earning' : 'deduction', source: 'component', name: component.name, rule_text: rule, amount });
  }

  const hourlyRate = workingDays > 0 && input.shiftHours > 0 ? basic / workingDays / input.shiftHours : 0;
  const overtimeHours = input.approvedOvertimeMinutes / 60;
  if (overtimeHours > 0 && hourlyRate > 0) {
    const amount = roundMoney(overtimeHours * hourlyRate * input.overtimeMultiplier);
    lines.push({ kind: 'earning', source: 'overtime', name: 'Overtime', rule_text: `${roundMoney(overtimeHours)} h × ${roundMoney(hourlyRate)} × ${input.overtimeMultiplier}`, amount });
  }

  const gross = roundMoney(lines.filter((line) => line.kind === 'earning').reduce((total, line) => total + line.amount, 0));

  if (contract.deduct_leave_from_basic_pay && lossOfPayDays > 0) {
    let amount: number;
    let rule: string;
    if (contract.calculate_daily_leave_amount) {
      const base = contract.daily_leave_amount_base === 'gross_pay' ? gross : contract.daily_leave_amount_base === 'monthly_ctc' ? (contract.monthly_ctc ?? 0) : basic;
      const divisor = contract.daily_leave_amount_divisor === 'calendar_days' ? calendarDays : workingDays;
      amount = divisor > 0 ? (base / divisor) * lossOfPayDays : 0;
      const baseName = contract.daily_leave_amount_base === 'gross_pay' ? 'gross' : contract.daily_leave_amount_base === 'monthly_ctc' ? 'monthly CTC' : 'basic';
      rule = `${roundMoney(base)} ${baseName} ÷ ${divisor} ${contract.daily_leave_amount_divisor === 'calendar_days' ? 'calendar' : 'working'} days × ${days(lossOfPayDays)}`;
    } else {
      amount = contract.deduction_for_one_leave_amount * lossOfPayDays;
      rule = `${roundMoney(contract.deduction_for_one_leave_amount)} per day × ${days(lossOfPayDays)}`;
    }
    // Loss of pay can never take more than was earned.
    lines.push({ kind: 'deduction', source: 'loss_of_pay', name: 'Loss of Pay', rule_text: rule, amount: Math.min(roundMoney(amount), gross) });
  }

  const loss = sum(lines, 'loss_of_pay');
  const deductions = sum(lines, 'component', 'deduction');
  return {
    lines, basic, allowances: sum(lines, 'component', 'earning'), overtime: sum(lines, 'overtime'), gross, loss_of_pay: loss, deductions,
    net: roundMoney(gross - loss - deductions), paid_days: Math.max(0, calendarDays - lossOfPayDays), hourly_rate: roundMoney(hourlyRate),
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
  const deductions = sum(lines, 'component', 'deduction');
  return {
    lines, basic, allowances: sum(lines, 'component', 'earning'), overtime: sum(lines, 'overtime'), gross, loss_of_pay: 0, deductions,
    net: roundMoney(gross - deductions), paid_days: 0, hourly_rate: roundMoney(rate),
  };
}
