import { describe, expect, it } from 'vitest';
import { shiftLabel } from '@/modules/attendance/shared/shiftLabel';

describe('shiftLabel', () => {
  it('says "No shift" when the day has none', () => {
    expect(shiftLabel(null)).toBe('No shift');
    expect(shiftLabel(undefined)).toBe('No shift');
  });

  it('adds the hours when the shift has them', () => {
    expect(shiftLabel({ name: 'Morning Shift', start_time: '09:00', end_time: '18:00' } as never)).toBe('Morning Shift · 09:00–18:00');
  });

  it('shows only the name when the hours are missing', () => {
    expect(shiftLabel({ name: 'Flexible', start_time: null, end_time: null } as never)).toBe('Flexible');
  });
});
