import { describe, expect, it } from 'vitest';
import { componentAmount } from '@/modules/payroll/shared/payroll.calculation';

describe('payroll calculation (browser copy of the server rule)', () => {
  it('works out a component on a basic pay like the server does (the payslip example: 6,500)', () => {
    expect(componentAmount(6500, 'percent_of_basic', 40)).toBe(2600);
    expect(componentAmount(6500, 'percent_of_basic', 12)).toBe(780);
    expect(componentAmount(6500, 'fixed', 300)).toBe(300);
    expect(componentAmount(1000.55, 'percent_of_basic', 12.5)).toBe(125.07);
  });
});
