import { describe, expect, it } from 'vitest';
import { computeBreakup, type BreakupComponent } from '../../../../src/services/payroll/payroll.breakup.js';

const component = (name: string, kind: BreakupComponent['kind'], calcType: BreakupComponent['calc_type'], value: number): BreakupComponent => ({ name, kind, calc_type: calcType, value });
const STANDARD: BreakupComponent[] = [
  component('House Rent Allowance', 'allowance', 'percent_of_basic', 40),
  component('Conveyance Allowance', 'allowance', 'fixed', 1600),
  component('Pension Contribution', 'deduction', 'percent_of_basic', 12),
  component('Payroll Tax', 'deduction', 'fixed', 120),
];

describe('computeBreakup (pay counted from the basic)', () => {
  it('yearly basic 300,000: monthly basic 25,000, gross = basic + allowances, deductions apart', () => {
    const result = computeBreakup({ monthlyBasic: 300000 / 12, components: STANDARD });
    expect(result).toMatchObject({ basic: 25000, allowances: 11600, gross: 36600, deductions: 3120, annualCtc: 439200 });
    expect(result.lines.filter((line) => line.kind === 'earning').map((line) => [line.name, line.amount])).toEqual([['Basic Pay', 25000], ['House Rent Allowance', 10000], ['Conveyance Allowance', 1600]]);
    expect(result.lines.filter((line) => line.kind === 'deduction').map((line) => [line.name, line.amount])).toEqual([['Pension Contribution', 3000], ['Payroll Tax', 120]]);
  });

  it('every allowance and deduction comes from a component: no component, no extra line', () => {
    const result = computeBreakup({ monthlyBasic: 25000, components: [] });
    expect(result).toMatchObject({ basic: 25000, allowances: 0, deductions: 0, gross: 25000, annualCtc: 300000 });
    expect(result.lines).toHaveLength(1);
  });

  it('changing a fixed allowance changes the gross by exactly that amount (nothing is balanced against a CTC)', () => {
    const base = computeBreakup({ monthlyBasic: 25000, components: STANDARD });
    const more = computeBreakup({ monthlyBasic: 25000, components: STANDARD.map((item) => (item.name === 'Conveyance Allowance' ? { ...item, value: 1800 } : item)) });
    expect(more.gross - base.gross).toBe(200);
    expect(more.deductions).toBe(base.deductions);
  });

  it('percent components follow the basic, fixed ones do not', () => {
    const low = computeBreakup({ monthlyBasic: 10000, components: STANDARD });
    expect(low.lines.find((line) => line.name === 'House Rent Allowance')?.amount).toBe(4000);
    expect(low.lines.find((line) => line.name === 'Conveyance Allowance')?.amount).toBe(1600);
    expect(low.lines.find((line) => line.name === 'Pension Contribution')?.amount).toBe(1200);
    expect(low.lines.find((line) => line.name === 'Payroll Tax')?.amount).toBe(120);
  });

  it('rounds the monthly basic once: a yearly basic of 100,000 is 8,333.33 a month', () => {
    expect(computeBreakup({ monthlyBasic: 100000 / 12, components: [] }).basic).toBe(8333.33);
  });

  it('shows the rule behind each line', () => {
    const result = computeBreakup({ monthlyBasic: 25000, components: STANDARD });
    expect(result.lines.map((line) => line.rule_text)).toEqual(['Contract basic', '40% of basic', 'Fixed amount', '12% of basic', 'Fixed amount']);
  });
});
