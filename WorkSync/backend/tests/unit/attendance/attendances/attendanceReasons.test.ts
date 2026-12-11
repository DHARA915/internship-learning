import { describe, expect, it } from 'vitest';
import { pendingReasons, type DayFacts } from '../../../../src/utils/attendanceReasons.js';

const day = (patch: Partial<DayFacts> = {}): DayFacts => ({ clock_status: 'closed', is_validated: false, late_minutes: 0, early_out_minutes: 0, short_minutes: 0, source: 'clock', request_waiting: false, ...patch });
const codes = (facts: DayFacts) => pendingReasons(facts).map((reason) => reason.code);

describe('why a day is Pending', () => {
  it('a Confirmed day and a running day have no reasons', () => {
    expect(pendingReasons(day({ is_validated: true, late_minutes: 30 }))).toEqual([]);
    expect(pendingReasons(day({ clock_status: 'working', late_minutes: 30 }))).toEqual([]);
  });

  it('names every cause with its size, in a fixed order', () => {
    const reasons = pendingReasons(day({ clock_status: 'auto_closed', late_minutes: 21, early_out_minutes: 60, short_minutes: 75, source: 'request', request_waiting: true }));
    expect(reasons.map((reason) => reason.code)).toEqual(['closed_automatically', 'late', 'early_out', 'short', 'changed_by_hand', 'request_waiting']);
    expect(reasons.find((reason) => reason.code === 'late')!.label).toBe('Late check-in by 21 min');
    expect(reasons.find((reason) => reason.code === 'early_out')!.label).toBe('Left 1 h before the shift ended');
    expect(reasons.find((reason) => reason.code === 'short')!.label).toBe("Worked 1 h 15 min less than the shift's minimum");
  });

  it('one cause at a time', () => {
    expect(codes(day({ late_minutes: 5 }))).toEqual(['late']);
    expect(codes(day({ early_out_minutes: 5 }))).toEqual(['early_out']);
    expect(codes(day({ short_minutes: 5 }))).toEqual(['short']);
    expect(codes(day({ source: 'manual' }))).toEqual(['changed_by_hand']);
    expect(codes(day({ request_waiting: true }))).toEqual(['request_waiting']);
  });

  it('a Pending day with none of the causes still says why: it has not been reviewed', () => {
    expect(codes(day())).toEqual(['not_reviewed']);
  });
});
