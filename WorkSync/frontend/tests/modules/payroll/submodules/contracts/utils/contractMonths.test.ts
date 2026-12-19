import { describe, expect, it } from 'vitest';
import { coverageNote, monthsBetween } from '@/modules/payroll/submodules/contracts/utils/contractMonths';

describe('contract months', () => {
  it('counts the months a contract covers, across a year end', () => {
    expect(monthsBetween('2027-01-01', '2027-03-31')).toBe(3);
    expect(monthsBetween('2026-11-01', '2027-02-28')).toBe(4);
    expect(monthsBetween('2027-05-01', '2027-05-31')).toBe(1);
  });

  it('counts a month the contract only partly covers as a month', () => {
    expect(monthsBetween('2026-12-09', '2027-02-12')).toBe(3);
  });

  it('says in words what the dates mean for payslips', () => {
    const rule = 'A payslip is made for each month once it is over; a month the contract covers only in part is paid for the days inside it.';
    expect(coverageNote('2027-01-01', '2027-03-31')).toBe(`Covers 3 months (Jan 2027 to Mar 2027). ${rule}`);
    expect(coverageNote('2027-05-01', '2027-05-31')).toBe(`Covers 1 month (May 2027). ${rule}`);
    expect(coverageNote('2027-01-01', '')).toBe(`Starts Jan 2027 and renews every month until you end it. ${rule}`);
  });

  it('names the part months: a contract from the 9th of December to the 12th of February', () => {
    const rule = 'A payslip is made for each month once it is over; a month the contract covers only in part is paid for the days inside it.';
    expect(coverageNote('2026-12-09', '2027-02-12')).toBe(`Covers 3 months (Dec 2026 from the 9th to Feb 2027 until the 12th). ${rule}`);
    expect(coverageNote('2027-05-05', '2027-05-21')).toBe(`Covers 1 month (May 2027, the 5th to the 21st). ${rule}`);
    expect(coverageNote('2026-12-22', '')).toBe(`Starts Dec 2026 on the 22nd and renews every month until you end it. ${rule}`);
  });

  it('says nothing until there is a start date and the end is not before it', () => {
    expect(coverageNote('', '')).toBeNull();
    expect(coverageNote('2027-03-01', '2027-02-28')).toBeNull();
  });
});
