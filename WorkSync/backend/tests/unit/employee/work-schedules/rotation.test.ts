import { describe, expect, it } from 'vitest';
import { describeRule, nextSwitchAfter, stepIndexOn, switchesBy, type RotationRule } from '../../../../src/utils/rotation.js';

const after = (days: number, start = '2026-12-04'): RotationRule => ({ start_date: start, based_on: 'after', rotate_after_days: days, rotate_every: null });

describe('rotation maths', () => {
  it('after N days: switches on start + N, start + 2N …', () => {
    expect(nextSwitchAfter(after(7), '2026-12-04')).toBe('2026-12-11');
    expect(nextSwitchAfter(after(7), '2026-12-11')).toBe('2026-12-18');
    expect(switchesBy(after(7), '2026-12-10')).toBe(0);
    expect(switchesBy(after(7), '2026-12-11')).toBe(1);
    expect(switchesBy(after(7), '2026-12-25')).toBe(3);
  });

  it('cycles through the steps and starts on the first one', () => {
    const rule = after(7);
    expect([0, 7, 14, 21].map((data) => stepIndexOn(rule, `2026-12-${String(4 + data).padStart(2, '0')}`, 2))).toEqual([0, 1, 0, 1]);
    expect(stepIndexOn(rule, '2026-11-01', 2)).toBe(0); // before the start date
    expect(stepIndexOn(rule, '2026-12-30', 0)).toBe(0); // no steps
  });

  it('weekend: first chosen weekday after the start date, then weekly', () => {
    const rule: RotationRule = { start_date: '2026-12-07', based_on: 'weekend', rotate_after_days: null, rotate_every: 'saturday' }; // Monday
    expect(nextSwitchAfter(rule, '2026-12-07')).toBe('2026-12-12');
    expect(switchesBy(rule, '2026-12-19')).toBe(2);
    // Starting on the chosen weekday itself waits a full week.
    expect(nextSwitchAfter({ ...rule, start_date: '2026-12-12' }, '2026-12-12')).toBe('2026-12-19');
  });

  it('monthly: the chosen day, short months switch on their last day, "last" is always the last day', () => {
    const rule = (every: string): RotationRule => ({ start_date: '2026-01-31', based_on: 'monthly', rotate_after_days: null, rotate_every: every });
    expect(nextSwitchAfter(rule('31'), '2026-01-31')).toBe('2026-02-28');
    expect(nextSwitchAfter(rule('31'), '2026-02-28')).toBe('2026-03-31');
    expect(nextSwitchAfter(rule('5'), '2026-01-31')).toBe('2026-02-05');
    expect(nextSwitchAfter(rule('last'), '2026-01-31')).toBe('2026-02-28');
    expect(switchesBy(rule('5'), '2026-04-10')).toBe(3);
    expect(nextSwitchAfter({ ...rule('5'), start_date: '2026-12-20' }, '2026-12-20')).toBe('2027-01-05');
  });

  it('describes the rule like Horilla', () => {
    expect(describeRule(after(7))).toBe('Rotate after 7 days');
    expect(describeRule(after(1))).toBe('Rotate after 1 day');
    expect(describeRule({ based_on: 'weekend', rotate_after_days: null, rotate_every: 'friday' })).toBe('Rotate every Friday');
    expect(describeRule({ based_on: 'monthly', rotate_after_days: null, rotate_every: '22' })).toBe('Rotate on the 22nd of every month');
    expect(describeRule({ based_on: 'monthly', rotate_after_days: null, rotate_every: 'last' })).toBe('Rotate on the last day of every month');
  });
});
