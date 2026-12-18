import { describe, expect, it } from 'vitest';
import { computeHourlyPayslip, computePayslip, type EngineInput } from '../../../../src/services/payroll/payroll.payslip.engine.js';

const STANDARD = [
  { name: 'House Rent Allowance', kind: 'allowance' as const, calc_type: 'percent_of_basic' as const, value: 40 },
  { name: 'Special Allowance', kind: 'allowance' as const, calc_type: 'fixed' as const, value: 300 },
  { name: 'Pension Contribution', kind: 'deduction' as const, calc_type: 'percent_of_basic' as const, value: 12 },
  { name: 'Payroll Tax', kind: 'deduction' as const, calc_type: 'fixed' as const, value: 120 },
];
const input = (change: Omit<Partial<EngineInput>, 'contract'> & { contract?: Partial<EngineInput['contract']> } = {}): EngineInput => ({
  components: STANDARD, calendarDays: 30, workingDays: 26, lossOfPayDays: 4, approvedOvertimeMinutes: 0, shiftHours: 8, overtimeMultiplier: 1.5, ...change,
  contract: {
    wage: 6500, monthly_ctc: null, deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true, deduction_for_one_leave_amount: 0,
    daily_leave_amount_base: 'basic_pay', daily_leave_amount_divisor: 'calendar_days', ...change.contract,
  },
});

describe('computePayslip', () => {
  it('works the agreed example: basic 6500, 30 days, 4 loss-of-pay days → net 7633.33', () => {
    const result = computePayslip(input());
    expect(result).toMatchObject({ basic: 6500, allowances: 2900, gross: 9400, loss_of_pay: 866.67, deductions: 900, net: 7633.33, paid_days: 26 });
  });

  it('pays approved overtime on the hourly rate × the multiplier (5 h → 234.38)', () => {
    const result = computePayslip(input({ approvedOvertimeMinutes: 300 }));
    expect(result).toMatchObject({ hourly_rate: 31.25, overtime: 234.38, gross: 9634.38, net: 7867.71 });
    expect(result.lines.find((line) => line.source === 'overtime')?.rule_text).toBe('5 h × 31.25 × 1.5');
  });

  it('has no loss-of-pay line without loss-of-pay days, and no overtime line without overtime', () => {
    const result = computePayslip(input({ lossOfPayDays: 0 }));
    expect(result.lines.map((line) => line.source)).toEqual(['basic', 'component', 'component', 'component', 'component']);
    expect(result.net).toBe(8500);
    expect(result.paid_days).toBe(30);
  });

  it('takes nothing off when the contract does not deduct loss of pay', () => {
    expect(computePayslip(input({ contract: { deduct_leave_from_basic_pay: false } })).net).toBe(8500);
  });

  it('divides by working days when the contract says so', () => {
    expect(computePayslip(input({ contract: { daily_leave_amount_divisor: 'working_days' } })).loss_of_pay).toBe(1000);
  });

  it('works the daily amount from gross or from monthly CTC', () => {
    expect(computePayslip(input({ contract: { daily_leave_amount_base: 'gross_pay' } })).loss_of_pay).toBe(1253.33);
    expect(computePayslip(input({ contract: { daily_leave_amount_base: 'monthly_ctc', monthly_ctc: 9000 } })).loss_of_pay).toBe(1200);
  });

  it('uses the fixed amount per day when daily calculation is off', () => {
    const result = computePayslip(input({ lossOfPayDays: 2.5, contract: { calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 200 } }));
    expect(result.loss_of_pay).toBe(500);
    expect(result.lines.find((line) => line.source === 'loss_of_pay')?.rule_text).toBe('200 per day × 2.5 days');
  });

  it('works without a structure (basic pay only)', () => {
    const result = computePayslip(input({ components: [], lossOfPayDays: 0 }));
    expect(result).toMatchObject({ gross: 6500, deductions: 0, net: 6500 });
  });

  it('never takes more loss of pay than was earned', () => {
    const result = computePayslip(input({ components: [], lossOfPayDays: 40 }));
    expect(result.loss_of_pay).toBe(6500);
    expect(result.net).toBe(0);
  });

  it('pays no overtime when the rate cannot be worked out (no working days or no shift hours)', () => {
    expect(computePayslip(input({ approvedOvertimeMinutes: 300, workingDays: 0 })).overtime).toBe(0);
    expect(computePayslip(input({ approvedOvertimeMinutes: 300, shiftHours: 0 })).overtime).toBe(0);
  });

  it('rounds every line once to two decimals', () => {
    const result = computePayslip(input({ contract: { wage: 1000.005 }, components: [{ name: 'Third', kind: 'allowance', calc_type: 'percent_of_basic', value: 33.33 }] }));
    expect(result.lines.every((line) => Math.abs(line.amount * 100 - Math.round(line.amount * 100)) < 1e-9)).toBe(true);
  });
});

describe('computeHourlyPayslip', () => {
  const hourly = (change: Partial<Parameters<typeof computeHourlyPayslip>[0]> = {}) => computeHourlyPayslip({
    hourlyRate: 25, components: STANDARD, calendarDays: 30, regularMinutes: 160 * 60, paidLeaveMinutes: 8 * 60, approvedOvertimeMinutes: 5 * 60, overtimeMultiplier: 1.5, ...change,
  });

  it('works the agreed example: 160 h + 8 h paid leave + 5 h overtime → net 5,743.50', () => {
    expect(hourly()).toMatchObject({ basic: 4200, allowances: 1980, overtime: 187.5, gross: 6367.5, deductions: 624, net: 5743.5, loss_of_pay: 0 });
  });

  it('shows hours and the rate on each line, and has no loss-of-pay line', () => {
    const result = hourly();
    expect(result.lines.find((line) => line.name === 'Hours Worked')?.rule_text).toBe('160 h × 25');
    expect(result.lines.find((line) => line.name === 'Paid Leave')?.rule_text).toBe('8 h × 25');
    expect(result.lines.find((line) => line.source === 'overtime')?.rule_text).toBe('5 h × 25 × 1.5');
    expect(result.lines.some((line) => line.source === 'loss_of_pay')).toBe(false);
  });

  it('percent components use the pay for the hours, fixed ones stay fixed', () => {
    const result = hourly({ regularMinutes: 60 * 10, paidLeaveMinutes: 0, approvedOvertimeMinutes: 0 });
    expect(result.basic).toBe(250);
    expect(result.lines.find((line) => line.name === 'House Rent Allowance')?.amount).toBe(100);
    expect(result.lines.find((line) => line.name === 'Special Allowance')?.amount).toBe(300);
  });

  it('no hours worked pays nothing but the fixed parts', () => {
    const result = hourly({ regularMinutes: 0, paidLeaveMinutes: 0, approvedOvertimeMinutes: 0, components: [] });
    expect(result).toMatchObject({ basic: 0, gross: 0, net: 0 });
  });
});
