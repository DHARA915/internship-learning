import { describe, expect, it } from 'vitest';
import { SAMPLE_BASIC, componentAmount, summarizeLines } from '@/modules/payroll/shared/payroll.calculation';

describe('payroll calculation (browser copy of the server rule)', () => {
  it('works out a component on a basic pay like the server does (the payslip example: 6,500)', () => {
    expect(componentAmount(6500, 'percent_of_basic', 40)).toBe(2600);
    expect(componentAmount(6500, 'percent_of_basic', 12)).toBe(780);
    expect(componentAmount(6500, 'fixed', 300)).toBe(300);
    expect(componentAmount(1000.55, 'percent_of_basic', 12.5)).toBe(125.07);
  });

  it('the Standard Employee structure on the sample basic: gross 9,400, deductions 900, net 8,500', () => {
    const lines = [
      { kind: 'allowance' as const, amount: componentAmount(SAMPLE_BASIC, 'percent_of_basic', 40) },
      { kind: 'allowance' as const, amount: componentAmount(SAMPLE_BASIC, 'fixed', 300) },
      { kind: 'deduction' as const, amount: componentAmount(SAMPLE_BASIC, 'percent_of_basic', 12) },
      { kind: 'deduction' as const, amount: componentAmount(SAMPLE_BASIC, 'fixed', 120) },
    ];
    expect(summarizeLines(SAMPLE_BASIC, lines)).toEqual({ allowances: 2900, gross: 9400, deductions: 900, net: 8500 });
    expect(summarizeLines(SAMPLE_BASIC, [])).toEqual({ allowances: 0, gross: 6500, deductions: 0, net: 6500 });
  });
});
