import { describe, expect, it } from 'vitest';
import { computeBreakup, type BreakupComponent } from '../../../../src/services/payroll/payroll.breakup.js';
import { computeHourlyPayslip, computePayslip, type EngineComponent, type EngineInput } from '../../../../src/services/payroll/payroll.payslip.engine.js';

/** Yearly basic 300,000 → monthly basic 25,000: the agreed worked example (gross 36,600, deductions 3,120). */
const STRUCTURE: BreakupComponent[] = [
  { name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40 },
  { name: 'Conveyance Allowance', kind: 'allowance', calc_type: 'fixed', value: 1600 },
  { name: 'Pension Contribution', kind: 'deduction', calc_type: 'percent_of_basic', value: 12 },
  { name: 'Payroll Tax', kind: 'deduction', calc_type: 'fixed', value: 120 },
];
const input = (change: Omit<Partial<EngineInput>, 'contract'> & { contract?: Partial<EngineInput['contract']>; components?: BreakupComponent[] } = {}): EngineInput => ({
  breakup: computeBreakup({ monthlyBasic: 25000, components: change.components ?? STRUCTURE }),
  calendarDays: 30, workingDays: 26, lossOfPayDays: 2, notEmployedDays: 0, overtimeDays: [], shiftHours: 8, overtimeMultiplier: 1.5,
  ...Object.fromEntries(Object.entries(change).filter(([key]) => key !== 'components' && key !== 'contract')),
  contract: {
    deduct_leave_from_basic_pay: true, calculate_daily_leave_amount: true, deduction_for_one_leave_amount: 0,
    daily_leave_amount_base: 'gross_pay', daily_leave_amount_divisor: 'calendar_days', ...change.contract,
  },
});

const HOURLY_COMPONENTS: EngineComponent[] = [
  { name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40 },
  { name: 'Special Allowance', kind: 'allowance', calc_type: 'fixed', value: 300 },
  { name: 'Pension Contribution', kind: 'deduction', calc_type: 'percent_of_basic', value: 12 },
  { name: 'Payroll Tax', kind: 'deduction', calc_type: 'fixed', value: 120 },
];

describe('computePayslip: a month the contract covers only in part', () => {
  // December 2026: 31 days, 23 working days; joined on the 9th, so the 6 working days of 1-8 December earn nothing.
  const december = { calendarDays: 31, workingDays: 23, lossOfPayDays: 0, notEmployedDays: 6, employedCalendarDays: 23 };

  it('pays per working day inside the contract: fixed pay 36,600 ÷ 23 × 6 days = 9,547.83 taken off', () => {
    const result = computePayslip(input(december));
    expect(result.loss_of_pay).toBe(9547.83);
    expect(result.lines.find((line) => line.name === 'Days outside the contract')).toMatchObject({ source: 'loss_of_pay', kind: 'deduction', amount: 9547.83 });
    expect(result.net).toBe(result.gross - result.loss_of_pay - result.deductions);
    expect(result.paid_days).toBe(23); // 9-31 December, not the whole month
  });

  it('does not depend on the contract loss-of-pay rule: a contract that deducts no leave still does not pay days nobody was employed', () => {
    const noLeaveDeduction = computePayslip(input({ ...december, contract: { deduct_leave_from_basic_pay: false } }));
    expect(noLeaveDeduction.loss_of_pay).toBe(9547.83);
    const fixedPerDay = computePayslip(input({ ...december, contract: { calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 200 } }));
    expect(fixedPerDay.loss_of_pay).toBe(9547.83);
  });

  it('counts the days outside the contract on working days even when leave is priced on calendar days, and adds absence on top by the contract rule', () => {
    const result = computePayslip(input({ ...december, lossOfPayDays: 1, contract: { daily_leave_amount_base: 'gross_pay', daily_leave_amount_divisor: 'calendar_days' } }));
    // 9,547.83 outside the contract + 1 day of 36,600 ÷ 31 = 1,180.65 for the absence
    expect(result.loss_of_pay).toBe(10728.48);
    expect(result.lines.filter((line) => line.source === 'loss_of_pay').map((line) => line.name)).toEqual(['Days outside the contract', 'Loss of Pay']);
  });

  it('a contract that ended on the 12th of a 28-day month (20 working days, 12 inside, 8 not): 36,600 ÷ 20 × 8 = 14,640 off', () => {
    const result = computePayslip(input({ calendarDays: 28, workingDays: 20, lossOfPayDays: 0, notEmployedDays: 8 }));
    expect(result.loss_of_pay).toBe(14640);
    expect(result.net).toBe(36600 - 14640 - result.deductions);
  });

  it('a whole month inside the contract has no such line', () => {
    const result = computePayslip(input({ lossOfPayDays: 0, notEmployedDays: 0 }));
    expect(result.lines.some((line) => line.name === 'Days outside the contract')).toBe(false);
  });

  it('never takes more than was earned and the net is never negative', () => {
    const result = computePayslip(input({ calendarDays: 31, workingDays: 23, lossOfPayDays: 23, notEmployedDays: 23 }));
    expect(result.loss_of_pay).toBe(36600);
    expect(result.net).toBeGreaterThanOrEqual(0);
  });
});

describe('computePayslip (pay counted from the basic)', () => {
  it('gross = basic + allowances: 25,000 + 10,000 + 1,600 = 36,600; net = gross − deductions = 33,480', () => {
    const result = computePayslip(input({ lossOfPayDays: 0 }));
    expect(result).toMatchObject({ basic: 25000, allowances: 11600, gross: 36600, deductions: 3120, net: 33480 });
    expect(result.lines.some((line) => line.source === 'balancing')).toBe(false);
  });

  it('takes loss of pay from gross: 2 days of 36,600 ÷ 30 = 2,440 → net 31,040', () => {
    const result = computePayslip(input());
    expect(result).toMatchObject({ loss_of_pay: 2440, net: 31040, paid_days: 28 });
  });

  it('has only earning and deduction lines, in a fixed order: earnings, loss of pay, deductions', () => {
    const result = computePayslip(input());
    expect(result.lines.map((line) => line.source)).toEqual(['basic', 'component', 'component', 'loss_of_pay', 'component', 'component']);
    expect(result.net).toBe(result.gross - result.loss_of_pay - result.deductions);
  });

  it('pays approved overtime on the hourly rate of the basic × the multiplier (5 h)', () => {
    const result = computePayslip(input({ lossOfPayDays: 0, overtimeDays: [{ minutes: 300, shiftHours: 8 }] }));
    // 25,000 ÷ 26 ÷ 8 = 120.19 per hour × 5 × 1.5
    expect(result.hourly_rate).toBe(120.19);
    expect(result.overtime).toBe(901.44);
    expect(result.gross).toBe(37501.44);
    expect(result.net).toBe(34381.44);
  });

  it('works the daily amount from basic or gross, or a fixed amount', () => {
    expect(computePayslip(input({ contract: { daily_leave_amount_base: 'basic_pay' } })).loss_of_pay).toBe(1666.67);
    const fixed = computePayslip(input({ lossOfPayDays: 2.5, contract: { calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 200 } }));
    expect(fixed.loss_of_pay).toBe(500);
    expect(fixed.lines.find((line) => line.source === 'loss_of_pay')?.rule_text).toBe('200 per day × 2.5 days');
  });

  it('divides by working days when the contract says so', () => {
    expect(computePayslip(input({ contract: { daily_leave_amount_divisor: 'working_days' } })).loss_of_pay).toBe(2815.38);
  });

  it('takes nothing off when the contract does not deduct loss of pay', () => {
    expect(computePayslip(input({ contract: { deduct_leave_from_basic_pay: false } })).net).toBe(33480);
  });

  it('never takes more loss of pay than was earned', () => {
    const result = computePayslip(input({ lossOfPayDays: 400, components: [] }));
    expect(result.loss_of_pay).toBe(result.gross);
    expect(result.net).toBe(0);
  });

  it('works a gross-based day from the fixed pay: overtime does not make a missed day cost more', () => {
    const without = computePayslip(input({ lossOfPayDays: 2 })).loss_of_pay;
    const withOvertime = computePayslip(input({ lossOfPayDays: 2, overtimeDays: [{ minutes: 300, shiftHours: 8 }] })).loss_of_pay;
    expect(withOvertime).toBe(without);
    expect(without).toBe(2440);
  });

  it('limits deductions to the pay that is left, so net is never negative (a month of full loss of pay)', () => {
    const result = computePayslip(input({ lossOfPayDays: 400 }));
    expect(result.loss_of_pay).toBe(36600);
    expect(result.deductions).toBe(0);
    expect(result.net).toBe(0);
    expect(result.lines.filter((line) => line.source === 'component' && line.kind === 'deduction').every((line) => line.rule_text.includes('limited to the pay left'))).toBe(true);
  });

  it('takes each deduction in order and limits only the one that no longer fits', () => {
    // Pay left after loss of pay: 36,600 − 33,600 = 3,000. Pension 3,000 fits; Payroll Tax 120 has nothing left.
    const result = computePayslip(input({ contract: { calculate_daily_leave_amount: false, deduction_for_one_leave_amount: 16800 } }));
    expect(result.loss_of_pay).toBe(33600);
    expect(result.deductions).toBe(3000);
    expect(result.net).toBe(0);
  });

  it('an hourly month with no hours worked still has no negative net', () => {
    const result = computeHourlyPayslip({ hourlyRate: 25, components: [{ name: 'Payroll Tax', kind: 'deduction', calc_type: 'fixed', value: 120 }], calendarDays: 30, regularMinutes: 0, paidLeaveMinutes: 0, approvedOvertimeMinutes: 0, overtimeMultiplier: 1.5 });
    expect(result).toMatchObject({ gross: 0, deductions: 0, net: 0 });
  });

  it('pays each overtime day at its own shift: 2 h on an 8 h shift and 2 h on a 6 h shift', () => {
    const result = computePayslip(input({ lossOfPayDays: 0, overtimeDays: [{ minutes: 120, shiftHours: 8 }, { minutes: 120, shiftHours: 6 }] }));
    // basic 25,000 ÷ 26 = 961.54 a day: ÷ 8 = 120.19, ÷ 6 = 160.26 an hour; (2 × 120.19 + 2 × 160.26) × 1.5 = 841.35
    expect(result.overtime).toBe(841.35);
    expect(result.lines.find((line) => line.source === 'overtime')?.rule_text).toBe('4 h × 140.22 × 1.5');
  });

  it('pays no overtime when the rate cannot be worked out (no working days or no shift hours)', () => {
    expect(computePayslip(input({ overtimeDays: [{ minutes: 300, shiftHours: 8 }], workingDays: 0 })).overtime).toBe(0);
    expect(computePayslip(input({ overtimeDays: [{ minutes: 300, shiftHours: 0 }], shiftHours: 0 })).overtime).toBe(0);
  });

  it('a structure with no components pays the basic only', () => {
    const result = computePayslip(input({ lossOfPayDays: 0, components: [] }));
    expect(result).toMatchObject({ basic: 25000, allowances: 0, gross: 25000, net: 25000 });
  });

  it('every line has at most two decimals', () => {
    const result = computePayslip({ ...input({ lossOfPayDays: 1.5 }), breakup: computeBreakup({ monthlyBasic: 100000 / 12, components: STRUCTURE }) });
    expect(result.lines.every((line) => Math.abs(line.amount * 100 - Math.round(line.amount * 100)) < 1e-9)).toBe(true);
  });
});

describe('computeHourlyPayslip', () => {
  const hourly = (change: Partial<Parameters<typeof computeHourlyPayslip>[0]> = {}) => computeHourlyPayslip({
    hourlyRate: 25, components: HOURLY_COMPONENTS, calendarDays: 30, regularMinutes: 160 * 60, paidLeaveMinutes: 8 * 60, approvedOvertimeMinutes: 5 * 60, overtimeMultiplier: 1.5, ...change,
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
