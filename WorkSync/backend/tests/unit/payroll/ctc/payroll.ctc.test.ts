import { describe, expect, it } from 'vitest';
import { computeYearly, contractMonths } from '../../../../src/services/payroll/payroll.ctc.js';
import type { BreakupComponent } from '../../../../src/services/payroll/payroll.breakup.js';

/** The agreed example: basic 29,166.67, HRA 40% of basic, a fixed Special Allowance of 500; Employee PF 12% of basic and Professional Tax 120 come off. */
const COMPONENTS: BreakupComponent[] = [
  { name: 'House Rent Allowance', kind: 'allowance', calc_type: 'percent_of_basic', value: 40 },
  { name: 'Special Allowance', kind: 'allowance', calc_type: 'fixed', value: 500 },
  { name: 'Employee PF', kind: 'deduction', calc_type: 'percent_of_basic', value: 12 },
  { name: 'Professional Tax', kind: 'deduction', calc_type: 'fixed', value: 120 },
];
const RATES = { employerPfPercent: 12, gratuityPercent: 4.81 };
const yearly = (change: Partial<Parameters<typeof computeYearly>[0]> = {}) => computeYearly({
  monthlyBasic: 29166.67, components: COMPONENTS, months: 1, employerContributions: false, rates: RATES, ...change,
});

describe('computeYearly: the agreed example', () => {
  it('flag off, 1 month: CTC 41,333.34, annualised 496,000.08, net 37,713.34', () => {
    expect(yearly()).toMatchObject({ gross: 41333.34, employerTotal: 0, monthlyCtc: 41333.34, annualisedCtc: 496000.08, net: 37713.34, contractTotal: 41333.34, deductions: 3620 });
    expect(yearly().employerLines).toEqual([]);
  });

  it('flag on, 1 month: employer PF 3,500.00 and gratuity 1,402.92 make CTC 46,236.26, annualised 554,835.12, and take-home does not change', () => {
    const result = yearly({ employerContributions: true });
    expect(result.employerLines).toEqual([
      { name: 'Employer PF', rule_text: '12% of basic', amount: 3500 },
      { name: 'Gratuity', rule_text: '4.81% of basic', amount: 1402.92 },
    ]);
    expect(result).toMatchObject({ gross: 41333.34, monthlyCtc: 46236.26, annualisedCtc: 554835.12, net: 37713.34, contractTotal: 46236.26 });
  });

  it('flag on: the contract total for 2 and 3 months is 92,472.52 and 138,708.78', () => {
    expect(yearly({ employerContributions: true, months: 2 }).contractTotal).toBe(92472.52);
    expect(yearly({ employerContributions: true, months: 3 }).contractTotal).toBe(138708.78);
  });

  it('flag off: the contract total for 2, 3 and 12 months is 82,666.68, 124,000.02 and 496,000.08', () => {
    expect(yearly({ months: 2 }).contractTotal).toBe(82666.68);
    expect(yearly({ months: 3 }).contractTotal).toBe(124000.02);
    expect(yearly({ months: 12 }).contractTotal).toBe(496000.08);
  });

  it('take-home for 1, 2, 3 and 12 months of the flag-on contract: net is the same whatever the flag', () => {
    const net = yearly({ employerContributions: true }).net;
    expect([1, 2, 3, 12].map((months) => Math.round(net * months * 100) / 100)).toEqual([37713.34, 75426.68, 113140.02, 452560.08]);
  });
});

describe('computeYearly: rules', () => {
  it('no allowances and no deductions: gross = basic and net = gross', () => {
    const result = yearly({ components: [] });
    expect(result).toMatchObject({ basic: 29166.67, allowances: 0, deductions: 0, gross: 29166.67, net: 29166.67, problem: null });
  });

  it('deductions larger than the gross are an error: take-home would be negative', () => {
    const result = yearly({ monthlyBasic: 1000, components: [{ name: 'Big Deduction', kind: 'deduction', calc_type: 'fixed', value: 1500 }] });
    expect(result.problem).toMatch(/more than the gross pay/);
    expect(result.net).toBeLessThan(0);
  });

  it('flag on but both rates 0 is the same as off', () => {
    const result = yearly({ employerContributions: true, rates: { employerPfPercent: 0, gratuityPercent: 0 } });
    expect(result.employerLines).toEqual([]);
    expect(result.monthlyCtc).toBe(result.gross);
  });

  it('flag on with one rate 0 adds only the other line', () => {
    const result = yearly({ employerContributions: true, rates: { employerPfPercent: 12, gratuityPercent: 0 } });
    expect(result.employerLines.map((line) => line.name)).toEqual(['Employer PF']);
    expect(result.monthlyCtc).toBe(44833.34);
  });

  it('a contract with no end date has no contract total (it renews every month) but still has the annualised CTC', () => {
    const result = yearly({ months: null, employerContributions: true });
    expect(result.contractTotal).toBeNull();
    expect(result.annualisedCtc).toBe(554835.12);
  });

  it('warns when the basic is under 50% of the monthly CTC, and not otherwise', () => {
    expect(yearly().warning).toBeNull();
    expect(yearly({ monthlyBasic: 10000, components: [{ name: 'Big Allowance', kind: 'allowance', calc_type: 'fixed', value: 20000 }] }).warning).toMatch(/33\.33% of the monthly CTC/);
  });

  it('the annualised CTC is the rounded monthly CTC × 12, so it equals what twelve payslips add up to', () => {
    const result = yearly({ monthlyBasic: 1000.005, employerContributions: true });
    expect(result.annualisedCtc).toBe(Math.round(result.monthlyCtc * 12 * 100) / 100);
  });
});

describe('contractMonths', () => {
  it('counts the whole calendar months from the first day to the last day', () => {
    expect(contractMonths('2026-09-01', '2026-09-30')).toBe(1);
    expect(contractMonths('2026-09-01', '2026-11-30')).toBe(3);
    expect(contractMonths('2026-01-01', '2026-12-31')).toBe(12);
    expect(contractMonths('2026-11-01', '2027-02-28')).toBe(4);
  });
  it('counts a month the contract covers only in part by the share of its days', () => {
    // 9-31 December = 23/31, January = 1, 1-12 February = 12/28
    expect(contractMonths('2026-12-09', '2027-02-12')).toBe(2.17);
    expect(contractMonths('2026-12-09', '2026-12-31')).toBe(0.74);
    expect(contractMonths('2026-12-15', '2026-12-15')).toBe(0.03);
  });
  it('is null when the end is before the start', () => {
    expect(contractMonths('2026-12-09', '2026-12-08')).toBeNull();
  });
  it('is null while there is no end date', () => {
    expect(contractMonths('2026-09-01', null)).toBeNull();
  });
});
