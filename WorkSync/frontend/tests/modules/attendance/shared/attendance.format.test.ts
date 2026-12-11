import { describe, expect, it } from 'vitest';
import { formatHoursMinutes, parseHoursMinutes, shortTime } from '@/modules/attendance/shared/attendance.format';

describe('attendance formats', () => {
  it('shows minutes as HH:MM', () => {
    expect(formatHoursMinutes(0)).toBe('00:00');
    expect(formatHoursMinutes(375)).toBe('06:15');
    expect(formatHoursMinutes(600)).toBe('10:00');
  });
  it('shortens a time of day and keeps an empty one empty', () => {
    expect(shortTime('09:00:30')).toBe('09:00');
    expect(shortTime(null)).toBeNull();
  });
  it('reads typed hours: 1:30, 01:30, 2 — and nothing else', () => {
    expect(parseHoursMinutes('1:30')).toBe(90);
    expect(parseHoursMinutes('01:30')).toBe(90);
    expect(parseHoursMinutes(' 2 ')).toBe(120);
    for (const bad of ['', 'abc', '1:75', '1:5', '-1', '1.5']) expect(parseHoursMinutes(bad)).toBeNull();
  });
});
