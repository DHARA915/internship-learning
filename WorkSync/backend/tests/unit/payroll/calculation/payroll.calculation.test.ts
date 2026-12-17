import { describe, expect, it } from 'vitest';
import { computeComponentAmount, roundMoney } from '../../../../src/services/payroll/payroll.calculation.js';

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
