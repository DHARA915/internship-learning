import { describe, expect, it } from 'vitest';
import { addDays, addMonths, countLeaveDays, countLeaveDaysByMonth, eachDate, isHolidayOn, isoWeekday, isWeeklyOff, monthRange, partOn, rangesOverlap, spansConflict, weekOfMonth } from '../../../../src/utils/leaveCalendar.js';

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

describe('counting leave days', () => {
  const span = (start: string, end: string, startBreakdown: 'full' | 'first_half' | 'second_half' = 'full', endBreakdown: 'full' | 'first_half' | 'second_half' = 'full') => ({ start, end, startBreakdown, endBreakdown });
  const none = () => false;
  const weekend = (date: string) => [6, 7].includes(isoWeekday(date));

  it('counts every date as a day, ends included', () => {
    expect(countLeaveDays(span('2026-12-07', '2026-12-09'), none)).toBe(3);
    expect(countLeaveDays(span('2026-12-07', '2026-12-07'), none)).toBe(1);
  });

  it('skips the dates that are not working days', () => {
    // Fri 11 Dec to Mon 14 Dec: the weekend is off, so 2 days.
    expect(countLeaveDays(span('2026-12-11', '2026-12-14'), weekend)).toBe(2);
    expect(countLeaveDays(span('2026-12-12', '2026-12-13'), weekend)).toBe(0);
  });

  it('a half day counts 0.5, on its own and at the ends of a longer leave', () => {
    expect(countLeaveDays(span('2026-12-07', '2026-12-07', 'first_half'), none)).toBe(0.5);
    expect(countLeaveDays(span('2026-12-07', '2026-12-07', 'second_half', 'full'), none)).toBe(0.5); // one day: the start breakdown rules
    expect(countLeaveDays(span('2026-12-07', '2026-12-09', 'second_half', 'first_half'), none)).toBe(2);
    expect(countLeaveDays(span('2026-12-07', '2026-12-09', 'full', 'first_half'), none)).toBe(2.5);
  });

  it('a half day on a day off counts nothing', () => {
    expect(countLeaveDays(span('2026-12-12', '2026-12-12', 'first_half'), weekend)).toBe(0);
  });
});

describe('leave that clashes', () => {
  const span = (start: string, end: string, startBreakdown: 'full' | 'first_half' | 'second_half' = 'full', endBreakdown: 'full' | 'first_half' | 'second_half' = 'full') => ({ start, end, startBreakdown, endBreakdown });

  it('any shared whole day is a clash', () => {
    expect(spansConflict(span('2026-12-07', '2026-12-09'), span('2026-12-09', '2026-12-10'))).toBe(true);
    expect(spansConflict(span('2026-12-07', '2026-12-08'), span('2026-12-09', '2026-12-10'))).toBe(false);
  });

  it('a morning and an afternoon leave on the same day do not clash, two mornings do', () => {
    expect(spansConflict(span('2026-12-07', '2026-12-07', 'first_half'), span('2026-12-07', '2026-12-07', 'second_half'))).toBe(false);
    expect(spansConflict(span('2026-12-07', '2026-12-07', 'first_half'), span('2026-12-07', '2026-12-07', 'first_half'))).toBe(true);
  });

  it('a leave that starts in the afternoon leaves the morning of its first day free', () => {
    expect(spansConflict(span('2026-12-07', '2026-12-09', 'second_half'), span('2026-12-07', '2026-12-07', 'first_half'))).toBe(false);
    expect(spansConflict(span('2026-12-07', '2026-12-09', 'second_half'), span('2026-12-07', '2026-12-07', 'second_half'))).toBe(true);
  });
});

describe('adding days to a date', () => {
  it('moves forward and back across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2026-12-10', 0)).toBe('2026-12-10');
  });
});

describe('partOn', () => {
  const span = { start: '2027-03-01', end: '2027-03-03', startBreakdown: 'second_half' as const, endBreakdown: 'first_half' as const };
  it('takes the start part on the first day, the whole day in between and the end part on the last day', () => {
    expect(partOn(span, '2027-03-01')).toBe('second_half');
    expect(partOn(span, '2027-03-02')).toBe('full');
    expect(partOn(span, '2027-03-03')).toBe('first_half');
  });
  it('a one-day leave uses the start part, and a date outside the leave has none', () => {
    expect(partOn({ start: '2027-03-01', end: '2027-03-01', startBreakdown: 'first_half', endBreakdown: 'full' }, '2027-03-01')).toBe('first_half');
    expect(partOn(span, '2027-03-04')).toBeNull();
  });
});

describe('leave days by month', () => {
  const weekend = (date: string) => [6, 7].includes(isoWeekday(date));

  it('splits a request that crosses a month end, skipping the days the caller says are not working days', () => {
    // Fri 27 Nov to Tue 1 Dec 2026: Friday and Monday 30 Nov in November, Tuesday in December (the weekend is skipped).
    const span = { start: '2026-11-27', end: '2026-12-01', startBreakdown: 'full' as const, endBreakdown: 'full' as const };
    expect([...countLeaveDaysByMonth(span, weekend)]).toEqual([['2026-11', 2], ['2026-12', 1]]);
  });

  it('counts half days as 0.5 in their own month and agrees with the total', () => {
    // Thu 31 Dec (afternoon), Fri 1 Jan, Mon 4 Jan (morning).
    const span = { start: '2026-12-31', end: '2027-01-04', startBreakdown: 'second_half' as const, endBreakdown: 'first_half' as const };
    const months = countLeaveDaysByMonth(span, weekend);
    expect([...months]).toEqual([['2026-12', 0.5], ['2027-01', 1.5]]);
    expect([...months.values()].reduce((sum, days) => sum + days, 0)).toBe(countLeaveDays(span, weekend));
  });
});

describe('month helpers', () => {
  it('gives the first and last date of a month, in a leap year too', () => {
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
    expect(monthRange('2028-02')).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });

  it('adds months and keeps the day, or the last day of a shorter month', () => {
    expect(addMonths('2026-09-15', 3)).toBe('2026-12-15');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-31', 2)).toBe('2027-02-28');
    expect(addMonths('2026-05-10', 0)).toBe('2026-05-10');
  });
});

