import { describe, expect, it } from 'vitest';
import { describeValue, formatMoney } from '@/modules/payroll/shared/payroll.format';

describe('payroll format', () => {
  it('shows money with 2 decimals and a percent as "% of basic"', () => {
    expect(formatMoney(300)).toMatch(/300\.00$/);
    expect(describeValue('percent_of_basic', 40)).toBe('40% of basic');
    expect(describeValue('fixed', 120)).toMatch(/120\.00$/);
  });
});
