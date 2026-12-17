import { describe, expect, it } from 'vitest';
import { SAMPLE_BASIC, computeComponentAmount, roundMoney, summarizeLines } from '../../../../src/services/payroll/payroll.calculation.js';

describe('computeComponentAmount', () => {
  it('a fixed component is its value, whatever the basic', () => {
    expect(computeComponentAmount(6500, 'fixed', 300)).toBe(300);
    expect(computeComponentAmount(0, 'fixed', 120)).toBe(120);
  });

  it('a percent component is that share of the basic (the payslip example: 6500)', () => {
    expect(computeComponentAmount(6500, 'percent_of_basic', 40)).toBe(2600);
    expect(computeComponentAmount(6500, 'percent_of_basic', 12)).toBe(780);
  });

  it('rounds once to 2 decimals, half up', () => {
    expect(computeComponentAmount(1000.55, 'percent_of_basic', 12.5)).toBe(125.07);
    expect(roundMoney(866.666666)).toBe(866.67);
    expect(roundMoney(0.005)).toBe(0.01);
  });

  it('matches the payslip: 9400 gross, 900 deducted by components', () => {
    const basic = 6500;
    const gross = basic + computeComponentAmount(basic, 'percent_of_basic', 40) + computeComponentAmount(basic, 'fixed', 300);
    const deductions = computeComponentAmount(basic, 'percent_of_basic', 12) + computeComponentAmount(basic, 'fixed', 120);
    expect([gross, deductions]).toEqual([9400, 900]);
  });
});

describe('summarizeLines', () => {
  const standard = [
    { kind: 'allowance' as const, amount: computeComponentAmount(SAMPLE_BASIC, 'percent_of_basic', 40) },
    { kind: 'allowance' as const, amount: computeComponentAmount(SAMPLE_BASIC, 'fixed', 300) },
    { kind: 'deduction' as const, amount: computeComponentAmount(SAMPLE_BASIC, 'percent_of_basic', 12) },
    { kind: 'deduction' as const, amount: computeComponentAmount(SAMPLE_BASIC, 'fixed', 120) },
  ];

  it('the Standard Employee structure on the sample basic: gross 9,400, deductions 900, net 8,500', () => {
    expect(summarizeLines(SAMPLE_BASIC, standard)).toEqual({ allowances: 2900, gross: 9400, deductions: 900, net: 8500 });
  });

  it('an empty structure is basic pay only', () => {
    expect(summarizeLines(SAMPLE_BASIC, [])).toEqual({ allowances: 0, gross: 6500, deductions: 0, net: 6500 });
  });

  it('an override changes only that line (House Rent at 50% gives gross 10,050)', () => {
    const overridden = [{ kind: 'allowance' as const, amount: computeComponentAmount(SAMPLE_BASIC, 'percent_of_basic', 50) }, ...standard.slice(1)];
    expect(summarizeLines(SAMPLE_BASIC, overridden).gross).toBe(10050);
  });
});
