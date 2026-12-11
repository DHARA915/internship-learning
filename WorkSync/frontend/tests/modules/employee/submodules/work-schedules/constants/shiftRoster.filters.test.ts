import { describe, expect, it } from 'vitest';
import { addDays, daysIn, weekOf } from '@/modules/employee/submodules/work-schedules/constants/shiftRoster.filters';

describe('roster dates', () => {
  it('a week runs Monday to Sunday, whatever day inside it is given', () => {
    expect(weekOf('2026-12-07')).toEqual(['2026-12-07', '2026-12-13']); // Monday
    expect(weekOf('2026-12-10')).toEqual(['2026-12-07', '2026-12-13']); // Thursday
    expect(weekOf('2026-12-13')).toEqual(['2026-12-07', '2026-12-13']); // Sunday
  });

  it('moves across months and years and counts days inclusively', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysIn('2026-12-07', '2026-12-13')).toBe(7);
    expect(daysIn('2026-12-07', '2026-12-07')).toBe(1);
  });
});
