import { describe, expect, it } from 'vitest';
import { addMonths, latestResetDate } from '../../../../src/utils/leaveCycle.js';

describe('latestResetDate', () => {
  it('a yearly balance resets on 1 January unless another date is set', () => {
    expect(latestResetDate({ reset_period: 'yearly', reset_month: null, reset_day: null }, '2026-12-10')).toBe('2026-01-01');
    expect(latestResetDate({ reset_period: 'yearly', reset_month: 4, reset_day: 15 }, '2026-12-10')).toBe('2026-04-15');
  });
  it('before this year’s reset date, the last one was last year', () => {
    expect(latestResetDate({ reset_period: 'yearly', reset_month: 4, reset_day: 1 }, '2026-03-31')).toBe('2025-04-01');
    expect(latestResetDate({ reset_period: 'yearly', reset_month: 4, reset_day: 1 }, '2026-04-01')).toBe('2026-04-01');
  });
  it('a monthly balance resets on its day each month, across a year end', () => {
    expect(latestResetDate({ reset_period: 'monthly', reset_month: null, reset_day: 10 }, '2026-12-10')).toBe('2026-12-10');
    expect(latestResetDate({ reset_period: 'monthly', reset_month: null, reset_day: 10 }, '2026-12-09')).toBe('2026-11-10');
    expect(latestResetDate({ reset_period: 'monthly', reset_month: null, reset_day: 20 }, '2027-01-05')).toBe('2026-12-20');
  });
  it('a type that never resets has no reset date', () => {
    expect(latestResetDate({ reset_period: 'none', reset_month: null, reset_day: null }, '2026-12-10')).toBeNull();
  });
});

describe('addMonths', () => {
  it('adds months across a year end and keeps the day', () => {
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2026-01-01', 12)).toBe('2027-01-01');
  });
  it('uses the last day of a shorter month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });
});
