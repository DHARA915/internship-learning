import { describe, expect, it } from 'vitest';
import { dayCount, finishedMonths, hoursLabel, monthLabel } from '@/modules/payroll/submodules/payslips/utils/payslipMonth';

describe('payslip month helpers', () => {
  it('names a month from a date or a month text', () => {
    expect(monthLabel('2026-11-01')).toBe('November 2026');
    expect(monthLabel('2027-01')).toBe('January 2027');
  });
  it('offers only finished months, newest first, across a year end', () => {
    const months = finishedMonths(3, new Date('2027-01-15T10:00:00Z'));
    expect(months.map((month) => month.value)).toEqual(['2026-12', '2026-11', '2026-10']);
    expect(months[0]?.label).toBe('December 2026');
  });
  it('writes overtime hours and day counts', () => {
    expect(hoursLabel(330)).toBe('5 h 30 m');
    expect(dayCount(4)).toBe('4');
    expect(dayCount(2.5)).toBe('2.5');
  });
});
