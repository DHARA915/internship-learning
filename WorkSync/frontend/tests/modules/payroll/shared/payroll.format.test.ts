import { describe, expect, it } from 'vitest';
import { componentAmount, describeValue, formatMoney } from '@/modules/payroll/shared/payroll.format';

describe('payroll format', () => {
  it('works out a component on a basic pay like the server does (the payslip example: 6,500)', () => {
    expect(componentAmount(6500, 'percent_of_basic', 40)).toBe(2600);
    expect(componentAmount(6500, 'percent_of_basic', 12)).toBe(780);
    expect(componentAmount(6500, 'fixed', 300)).toBe(300);
    expect(componentAmount(1000.55, 'percent_of_basic', 12.5)).toBe(125.07);
  });

  it('shows money with 2 decimals and a percent as "% of basic"', () => {
    expect(formatMoney(300)).toMatch(/300\.00$/);
    expect(describeValue('percent_of_basic', 40)).toBe('40% of basic');
    expect(describeValue('fixed', 120)).toMatch(/120\.00$/);
  });
});
