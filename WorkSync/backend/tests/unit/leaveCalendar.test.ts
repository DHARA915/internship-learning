import { describe, expect, it } from 'vitest';
import { eachDate, isHolidayOn, isoWeekday, isWeeklyOff, rangesOverlap, weekOfMonth } from '../../src/utils/leaveCalendar.js';

describe('weekday and week of the month', () => {
  it('numbers weekdays from Monday = 1 to Sunday = 7', () => {
    expect(isoWeekday('2026-12-07')).toBe(1); // Monday
    expect(isoWeekday('2026-12-12')).toBe(6); // Saturday
    expect(isoWeekday('2026-12-13')).toBe(7); // Sunday
  });
  it('counts the occurrence of the weekday within the month', () => {
    expect([1, 7, 8, 14, 15, 28, 29, 31].map((day) => weekOfMonth(`2026-12-${String(day).padStart(2, '0')}`))).toEqual([1, 1, 2, 2, 3, 4, 5, 5]);
  });
});

describe('weekly offs', () => {
  const everySunday = { weekday: 7, week_of_month: null };
  const secondAndFourthSaturday = [{ weekday: 6, week_of_month: 2 }, { weekday: 6, week_of_month: 4 }];
  it('every Sunday applies to all Sundays only', () => {
    expect(isWeeklyOff('2026-12-13', [everySunday])).toBe(true);
    expect(isWeeklyOff('2026-12-20', [everySunday])).toBe(true);
    expect(isWeeklyOff('2026-12-12', [everySunday])).toBe(false);
  });
  it('the 2nd and 4th Saturday apply to those Saturdays only', () => {
    expect(isWeeklyOff('2026-12-05', secondAndFourthSaturday)).toBe(false); // 1st Saturday
    expect(isWeeklyOff('2026-12-12', secondAndFourthSaturday)).toBe(true); // 2nd
    expect(isWeeklyOff('2026-12-19', secondAndFourthSaturday)).toBe(false); // 3rd
    expect(isWeeklyOff('2026-12-26', secondAndFourthSaturday)).toBe(true); // 4th
  });
  it('no rules means no weekly off', () => {
    expect(isWeeklyOff('2026-12-13', [])).toBe(false);
  });
});

describe('holidays', () => {
  it('a one-off holiday covers its dates in that year only', () => {
    const holiday = { start_date: '2026-12-24', end_date: '2026-12-26', is_recurring: false };
    expect(isHolidayOn('2026-12-25', holiday)).toBe(true);
    expect(isHolidayOn('2026-12-27', holiday)).toBe(false);
    expect(isHolidayOn('2027-12-25', holiday)).toBe(false);
  });
  it('a recurring holiday repeats every year', () => {
    const holiday = { start_date: '2026-12-25', end_date: '2026-12-25', is_recurring: true };
    expect(isHolidayOn('2027-12-25', holiday)).toBe(true);
    expect(isHolidayOn('2030-12-25', holiday)).toBe(true);
    expect(isHolidayOn('2027-12-26', holiday)).toBe(false);
  });
  it('a recurring holiday may run across the new year', () => {
    const holiday = { start_date: '2026-12-30', end_date: '2027-01-02', is_recurring: true };
    expect(isHolidayOn('2028-12-31', holiday)).toBe(true);
    expect(isHolidayOn('2029-01-01', holiday)).toBe(true);
    expect(isHolidayOn('2029-01-03', holiday)).toBe(false);
    expect(isHolidayOn('2029-12-29', holiday)).toBe(false);
  });
});

describe('date ranges', () => {
  it('lists every date, both ends included, across months', () => {
    expect(eachDate('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(eachDate('2026-12-05', '2026-12-05')).toEqual(['2026-12-05']);
    expect(eachDate('2026-12-06', '2026-12-05')).toEqual([]);
  });
  it('overlap includes the shared edge day', () => {
    expect(rangesOverlap({ start: '2026-12-01', end: '2026-12-05' }, { start: '2026-12-05', end: '2026-12-09' })).toBe(true);
    expect(rangesOverlap({ start: '2026-12-01', end: '2026-12-04' }, { start: '2026-12-05', end: '2026-12-09' })).toBe(false);
  });
});
