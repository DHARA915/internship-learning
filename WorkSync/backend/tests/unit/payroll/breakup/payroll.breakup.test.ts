import { describe, expect, it } from 'vitest';
import { computeBreakup, percentShareOfCtc, type BreakupComponent } from '../../../../src/services/payroll/payroll.breakup.js';

const component = (name: string, kind: BreakupComponent['kind'], calcType: BreakupComponent['calc_type'], value: number): BreakupComponent => ({ name, kind, calc_type: calcType, value });
const STANDARD: BreakupComponent[] = [
  component('House Rent Allowance', 'allowance', 'percent_of_basic', 40),
  component('Conveyance Allowance', 'allowance', 'fixed', 1600),
  component('Performance Allowance', 'allowance', 'percent_of_ctc', 5),
  component('Pension Contribution', 'deduction', 'percent_of_basic', 12),
  component('Payroll Tax', 'deduction', 'fixed', 120),
];

describe('computeBreakup', () => {
  it('splits 600,000 a year: basic 25,000, allowances and the Special Allowance that is left', () => {
    const result = computeBreakup({ monthlyCtc: 600000 / 12, basicPercent: 50, components: STANDARD.filter((item) => item.name !== 'Performance Allowance') });
    expect(result).toMatchObject({ monthlyCtc: 50000, basic: 25000, balancing: 13400, deductions: 3120, gross: 50000, problem: null });
    expect(result.lines.filter((line) => line.kind === 'earning').map((line) => line.name)).toEqual(['Basic Pay', 'House Rent Allowance', 'Conveyance Allowance', 'Special Allowance']);
  });

  it('takes "% of CTC" from the monthly CTC, not from the basic', () => {
    const result = computeBreakup({ monthlyCtc: 50000, basicPercent: 50, components: STANDARD });
    expect(result.lines.find((line) => line.name === 'Performance Allowance')).toMatchObject({ amount: 2500, rule_text: '5% of monthly CTC' });
    expect(result.balancing).toBe(10900);
  });

  it('fixed pay is the monthly CTC for any CTC and structure (the Special Allowance absorbs the rounding)', () => {
    for (const annual of [96000, 100000, 123456.78, 600000, 1_250_000.5, 999_999]) {
      for (const basicPercent of [35, 40, 50, 62.5]) {
        const result = computeBreakup({ monthlyCtc: Math.round((annual / 12) * 100) / 100, basicPercent, components: STANDARD });
        if (result.problem) continue;
        expect(Math.round(result.gross * 100) / 100).toBe(result.monthlyCtc);
      }
    }
  });

  it('rounds the monthly CTC once: 100,000 a year is 8,333.33 a month', () => {
    expect(computeBreakup({ monthlyCtc: 100000 / 12, basicPercent: 50, components: [] })).toMatchObject({ monthlyCtc: 8333.33, basic: 4166.67, balancing: 4166.66 });
  });

  it('refuses a split that takes more than the CTC, with the amount by which it is over', () => {
    const result = computeBreakup({ monthlyCtc: 5000, basicPercent: 50, components: STANDARD });
    expect(result.problem).toContain('more than the monthly CTC');
    expect(result.balancing).toBe(0);
  });

  it('puts deductions in their own lines and keeps them out of gross', () => {
    const result = computeBreakup({ monthlyCtc: 50000, basicPercent: 50, components: STANDARD });
    expect(result.lines.filter((line) => line.kind === 'deduction').map((line) => line.name)).toEqual(['Pension Contribution', 'Payroll Tax']);
    expect(result.gross).toBe(result.basic + result.allowances);
  });
});

describe('percentShareOfCtc', () => {
  it('adds the basic, the percent of basic and the percent of CTC parts of allowances (deductions do not count)', () => {
    expect(percentShareOfCtc(50, STANDARD)).toBe(50 + 20 + 5);
  });
  it('is just the basic when the structure has no percent rules', () => {
    expect(percentShareOfCtc(40, [component('Tax', 'deduction', 'percent_of_basic', 90)])).toBe(40);
  });
});
