import { describe, expect, it } from 'vitest';
import { formatDuration, summarizeDay, type ActivityPair, type ShiftDay, dayCredit, CREDIT_VALUE } from '../../../../src/utils/attendanceEngine.js';

const at = (time: string) => new Date(`2026-12-09T${time}:00Z`);
const pair = (checkIn: string, checkOut: string | null): ActivityPair => ({ checkIn: at(checkIn), checkOut: checkOut ? at(checkOut) : null });
// 09:00 to 18:00, 8 working hours minimum, 10 minutes grace.
const shift: ShiftDay = { start: at('09:00'), end: at('18:00'), minimumMinutes: 480, graceMinutes: 10 };
const NOON = at('12:00');

describe('worked and break time', () => {
  it('no punches: nothing', () => {
    const summary = summarizeDay([], shift, NOON);
    expect(summary).toMatchObject({ firstIn: null, lastOut: null, isOpen: false, workedMinutes: 0, breakMinutes: 0, lateMinutes: 0, shortMinutes: 0 });
  });

  it('one closed session: worked is the length, no break', () => {
    const summary = summarizeDay([pair('09:00', '17:30')], shift, at('20:00'));
    expect(summary).toMatchObject({ workedMinutes: 510, breakMinutes: 0, isOpen: false });
    expect(summary.firstIn).toEqual(at('09:00'));
    expect(summary.lastOut).toEqual(at('17:30'));
  });

  it('several sessions: worked adds the pairs, break is the gaps between them', () => {
    const summary = summarizeDay([pair('09:00', '13:00'), pair('13:45', '15:00'), pair('15:15', '18:00')], shift, at('20:00'));
    expect(summary.workedMinutes).toBe(240 + 75 + 165);
    expect(summary.breakMinutes).toBe(45 + 15);
    expect(summary.firstIn).toEqual(at('09:00'));
    expect(summary.lastOut).toEqual(at('18:00'));
  });

  it('sessions given out of order are sorted first', () => {
    const summary = summarizeDay([pair('14:00', '18:00'), pair('09:00', '13:00')], shift, at('20:00'));
    expect(summary.workedMinutes).toBe(480);
    expect(summary.breakMinutes).toBe(60);
    expect(summary.firstIn).toEqual(at('09:00'));
  });

  it('an open session counts up to now and the day has no check-out yet', () => {
    const summary = summarizeDay([pair('09:00', '11:00'), pair('11:30', null)], shift, at('13:00'));
    expect(summary).toMatchObject({ isOpen: true, lastOut: null, workedMinutes: 120 + 90, breakMinutes: 30 });
    expect(summary.workedSeconds).toBe((120 + 90) * 60);
  });

  it('whole minutes only: seconds are dropped, never rounded up', () => {
    const summary = summarizeDay([{ checkIn: at('09:00'), checkOut: new Date('2026-12-09T09:10:59Z') }], null, NOON);
    expect(summary.workedMinutes).toBe(10);
    expect(summary.workedSeconds).toBe(659);
  });

  it('a check-out before its check-in never gives negative time', () => {
    expect(summarizeDay([pair('10:00', '09:00')], shift, NOON).workedMinutes).toBe(0);
  });
});

describe('late and early out', () => {
  it('on time, and inside the grace, is not late', () => {
    expect(summarizeDay([pair('09:00', '18:00')], shift, NOON).lateMinutes).toBe(0);
    expect(summarizeDay([pair('09:10', '18:00')], shift, NOON).lateMinutes).toBe(0);
  });

  it('past the grace is late, counted from the shift start', () => {
    expect(summarizeDay([pair('09:11', '18:00')], shift, NOON).lateMinutes).toBe(11);
    expect(summarizeDay([pair('09:45', '18:00')], shift, NOON).lateMinutes).toBe(45);
  });

  it('late shows even while the day is still open', () => {
    expect(summarizeDay([pair('09:30', null)], shift, NOON).lateMinutes).toBe(30);
  });

  it('leaving more than the grace before the end is early out; inside the grace is not', () => {
    expect(summarizeDay([pair('09:00', '17:50')], shift, NOON).earlyOutMinutes).toBe(0);
    expect(summarizeDay([pair('09:00', '17:49')], shift, NOON).earlyOutMinutes).toBe(11);
    expect(summarizeDay([pair('09:00', '16:00')], shift, NOON).earlyOutMinutes).toBe(120);
  });

  it('early out is judged on the LAST check-out only, and only once the day is closed', () => {
    expect(summarizeDay([pair('09:00', '12:00'), pair('13:00', '18:00')], shift, NOON).earlyOutMinutes).toBe(0);
    expect(summarizeDay([pair('09:00', '12:00'), pair('13:00', null)], shift, NOON).earlyOutMinutes).toBe(0);
  });
});

describe('short hours and overtime', () => {
  it('less than the minimum is short, never overtime', () => {
    const summary = summarizeDay([pair('09:00', '16:00')], shift, at('20:00'));
    expect(summary).toMatchObject({ workedMinutes: 420, shortMinutes: 60, overtimeMinutes: 0 });
  });

  it('short follows the same tolerance as Day Credit: the shift grace when it is larger than 10 minutes', () => {
    const wideGrace: ShiftDay = { ...shift, graceMinutes: 15 };
    expect(summarizeDay([pair('09:00', '17:00')].map((day) => ({ ...day, checkOut: at('16:46') })), wideGrace, at('20:00'))).toMatchObject({ workedMinutes: 466, shortMinutes: 0 });
    expect(summarizeDay([pair('09:00', '16:44')], wideGrace, at('20:00'))).toMatchObject({ workedMinutes: 464, shortMinutes: 16 });
  });

  it('exactly the minimum is neither short nor overtime', () => {
    expect(summarizeDay([pair('09:00', '17:00')], shift, at('20:00'))).toMatchObject({ shortMinutes: 0, overtimeMinutes: 0 });
  });

  it('less than 30 minutes beyond the minimum is not overtime, 30 is', () => {
    expect(summarizeDay([pair('09:00', '17:29')], shift, at('21:00'))).toMatchObject({ workedMinutes: 509, overtimeMinutes: 0 });
    expect(summarizeDay([pair('09:00', '17:30')], shift, at('21:00'))).toMatchObject({ overtimeMinutes: 30 });
  });

  it('more than the minimum is overtime', () => {
    expect(summarizeDay([pair('09:00', '19:30')], shift, at('21:00'))).toMatchObject({ workedMinutes: 630, shortMinutes: 0, overtimeMinutes: 150 });
  });

  it('a long break reduces worked time, so the day can be short even from 09:00 to 18:00', () => {
    const summary = summarizeDay([pair('09:00', '12:00'), pair('14:00', '18:00')], shift, at('20:00'));
    expect(summary).toMatchObject({ workedMinutes: 420, breakMinutes: 120, shortMinutes: 60 });
  });

  it('short and overtime wait until the day is closed', () => {
    expect(summarizeDay([pair('09:00', null)], shift, at('10:00'))).toMatchObject({ shortMinutes: 0, overtimeMinutes: 0 });
  });
});

describe('days without a usable shift', () => {
  it('no shift: only the totals', () => {
    expect(summarizeDay([pair('10:00', '20:00')], null, NOON)).toMatchObject({
      workedMinutes: 600, lateMinutes: 0, earlyOutMinutes: 0, shortMinutes: 0, overtimeMinutes: 0,
    });
  });

  it('a shift with no minimum has no short or overtime (late and early out still apply)', () => {
    const noMinimum: ShiftDay = { ...shift, minimumMinutes: 0 };
    expect(summarizeDay([pair('09:30', '17:00')], noMinimum, NOON)).toMatchObject({ shortMinutes: 0, overtimeMinutes: 0, lateMinutes: 30, earlyOutMinutes: 60 });
  });
});

describe('formatDuration', () => {
  it('shows hours and padded minutes', () => {
    expect(formatDuration(0)).toBe('0h 00m');
    expect(formatDuration(485)).toBe('8h 05m');
    expect(formatDuration(630)).toBe('10h 30m');
  });
});

describe('day credit (full day, half day, absent)', () => {
  // minimum 480 minutes, grace 15
  it('the minimum, less the grace, is a Full Day (07:45 and more)', () => {
    expect(dayCredit(480, 480, 15)).toBe('full');
    expect(dayCredit(465, 480, 15)).toBe('full');
    expect(dayCredit(600, 480, 15)).toBe('full');
  });

  it('below that but at least half of the minimum is a Half Day', () => {
    expect(dayCredit(464, 480, 15)).toBe('half');
    expect(dayCredit(240, 480, 15)).toBe('half');
  });

  it('less than half of the minimum is Absent', () => {
    expect(dayCredit(239, 480, 15)).toBe('absent');
    expect(dayCredit(1, 480, 15)).toBe('absent');
  });

  it('a day with no shift minimum has no credit', () => {
    expect(dayCredit(500, 0, 0)).toBeNull();
  });

  it('adds up as days worked: Full 1, Half 0.5, Absent 0', () => {
    expect((['full', 'half', 'absent', 'full'] as const).reduce((sum, credit) => sum + CREDIT_VALUE[credit], 0)).toBe(2.5);
  });
});

describe('a few minutes either way is on time (10 minutes or less)', () => {
  it('late by 10 minutes is on time, by 11 is late', () => {
    expect(summarizeDay([pair('09:10', '17:10')], shift, at('20:00')).lateMinutes).toBe(0);
    expect(summarizeDay([pair('09:11', '17:11')], shift, at('20:00')).lateMinutes).toBe(11);
  });

  it('leaving 10 minutes early is on time, 11 is early out', () => {
    expect(summarizeDay([pair('09:00', '17:50')], shift, at('20:00')).earlyOutMinutes).toBe(0);
    expect(summarizeDay([pair('09:00', '17:49')], shift, at('20:00')).earlyOutMinutes).toBe(11);
  });

  it('7 minutes short of the minimum is not short; 11 minutes short is', () => {
    expect(summarizeDay([pair('09:00', '16:53')], shift, at('20:00')).shortMinutes).toBe(0);
    expect(summarizeDay([pair('09:00', '16:49')], shift, at('20:00')).shortMinutes).toBe(11);
  });

  it('the credit uses the same tolerance: 10 minutes short is still a Full Day, 11 is a Half Day', () => {
    expect(dayCredit(470, 480, 0)).toBe('full');
    expect(dayCredit(469, 480, 0)).toBe('half');
  });
});
