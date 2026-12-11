import { describe, expect, it } from 'vitest';
import { currentMonth, monthTitle, shiftMonth } from '@/components/common/calendar/monthMath';

describe('month helpers', () => {
  it('moves between months across the year end and names them', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 0)).toBe('2026-12');
    expect(monthTitle('2026-12')).toBe('December 2026');
  });

  it('names the current month from a given date', () => {
    expect(currentMonth(new Date(2026, 11, 9))).toBe('2026-12');
  });
});
