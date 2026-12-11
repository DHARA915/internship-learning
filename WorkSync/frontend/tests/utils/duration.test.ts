import { describe, expect, it } from 'vitest';
import { formatClock, formatWorked } from '@/utils/duration';

describe('duration formats', () => {
  it('formatClock shows a running timer as HH:MM:SS', () => {
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatClock(59)).toBe('00:00:59');
    expect(formatClock(3725)).toBe('01:02:05');
    expect(formatClock(36_000 + 59 * 60 + 9)).toBe('10:59:09');
  });

  it('formatWorked shows hours and padded minutes', () => {
    expect(formatWorked(0)).toBe('0h 00m');
    expect(formatWorked(29_100)).toBe('8h 05m');
    expect(formatWorked(59)).toBe('0h 00m');
  });
});
