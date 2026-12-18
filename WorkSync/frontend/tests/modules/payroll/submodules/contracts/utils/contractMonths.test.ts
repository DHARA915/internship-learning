import { describe, expect, it } from 'vitest';
import { coverageNote, monthsBetween } from '@/modules/payroll/submodules/contracts/utils/contractMonths';

describe('contract months', () => {
  it('counts the months a contract covers, across a year end', () => {
    expect(monthsBetween('2027-01-01', '2027-03-31')).toBe(3);
    expect(monthsBetween('2026-11-01', '2027-02-28')).toBe(4);
    expect(monthsBetween('2027-05-01', '2027-05-31')).toBe(1);
  });

  it('says in words what the dates mean for payslips', () => {
    expect(coverageNote('2027-01-01', '2027-03-31')).toBe('Covers 3 months (Jan 2027 to Mar 2027). A payslip is made for each month once it is over.');
    expect(coverageNote('2027-05-01', '2027-05-31')).toBe('Covers 1 month (May 2027). A payslip is made for each month once it is over.');
    expect(coverageNote('2027-01-01', '')).toBe('Starts Jan 2027 and renews every month until you end it. A payslip is made for each month once it is over.');
  });

  it('says nothing until the dates are whole months', () => {
    expect(coverageNote('2027-01-15', '')).toBeNull();
    expect(coverageNote('2027-01-01', '2027-03-30')).toBeNull();
    expect(coverageNote('2027-03-01', '2027-02-28')).toBeNull();
  });
});
