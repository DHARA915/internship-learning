import { describe, expect, it } from 'vitest';
import { currentValueText } from '@/modules/employee/submodules/requests/constants/currentValue';

describe('currentValueText', () => {
  it('names the current value', () => {
    expect(currentValueText('Your shift', 'Night Shift', null, null)).toBe('Your shift: Night Shift');
  });

  it('says "Not assigned" when there is none', () => {
    expect(currentValueText('Your work type', null, null, null)).toBe('Your work type: Not assigned');
  });

  it('adds when a temporary change ends and what comes after it', () => {
    expect(currentValueText('Your shift', 'Day Shift', '2026-12-13', 'Night Shift')).toMatch(/^Your shift: Day Shift · till .+, then Night Shift$/);
  });
});
