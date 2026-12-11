import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
const { buildDemoDay } = await import('../../../../src/database/demo-attendance.js');

const DAY_SHIFT = { start_time: '09:00', end_time: '18:00', minimum_working_minutes: 480, is_night_shift: false };
const NIGHT_SHIFT = { start_time: '22:00', end_time: '06:00', minimum_working_minutes: 450, is_night_shift: true };

/** A run of consecutive dates starting 1 October 2026. */
const dates = (count: number) => Array.from({ length: count }, (_unused, index) => new Date(Date.UTC(2026, 9, 1 + index)).toISOString().slice(0, 10));
const days = (employeeId: number, times: typeof DAY_SHIFT | null, count = 600) =>
  dates(count).map((date) => ({ date, day: buildDemoDay({ employeeId, date, times, graceMinutes: 10 }) }));

describe('buildDemoDay', () => {
  it('gives the same day for the same employee and date (the demo data is repeatable)', () => {
    const first = buildDemoDay({ employeeId: 7, date: '2026-11-12', times: DAY_SHIFT, graceMinutes: 10 });
    const second = buildDemoDay({ employeeId: 7, date: '2026-11-12', times: DAY_SHIFT, graceMinutes: 10 });
    expect(second).toEqual(first);
    expect(buildDemoDay({ employeeId: 8, date: '2026-11-12', times: DAY_SHIFT, graceMinutes: 10 })).not.toEqual(first);
  });

  it('every day is well formed: ordered sessions with no overlap, all closed, totals matching the sessions', () => {
    for (const { day } of days(3, DAY_SHIFT)) {
      if (!day) continue;
      expect(day.sessions.length).toBeGreaterThanOrEqual(1);
      let previousOut = 0;
      let worked = 0;
      for (const session of day.sessions) {
        expect(session.checkOut.getTime()).toBeGreaterThan(session.checkIn.getTime());
        expect(session.checkIn.getTime()).toBeGreaterThanOrEqual(previousOut);
        previousOut = session.checkOut.getTime();
        worked += session.checkOut.getTime() - session.checkIn.getTime();
      }
      expect(day.summary.isOpen).toBe(false);
      expect(day.summary.workedMinutes).toBe(Math.floor(worked / 60_000));
    }
  });

  it('mixes ordinary days with late, early, short, overtime and absent ones', () => {
    const all = days(5, DAY_SHIFT);
    const present = all.filter((entry) => entry.day);
    const share = (test: (summary: NonNullable<typeof present[number]['day']>['summary']) => boolean) => present.filter((entry) => test(entry.day!.summary)).length / present.length;
    expect(all.filter((entry) => !entry.day).length / all.length).toBeGreaterThan(0.03); // some absences
    expect(all.filter((entry) => !entry.day).length / all.length).toBeLessThan(0.1);
    expect(share((summary) => summary.lateMinutes > 0)).toBeGreaterThan(0.04);
    expect(share((summary) => summary.earlyOutMinutes > 0)).toBeGreaterThan(0.02);
    expect(share((summary) => summary.overtimeMinutes > 0)).toBeGreaterThan(0.02);
    expect(share((summary) => summary.shortMinutes > 0)).toBeGreaterThan(0.05);
    // Most days are clean, so the log and the dashboards look like a working company.
    expect(share((summary) => !summary.lateMinutes && !summary.earlyOutMinutes && !summary.shortMinutes && !summary.overtimeMinutes)).toBeGreaterThan(0.55);
  });

  it('most days have a lunch break (two sessions) and the gap is the break', () => {
    const present = days(2, DAY_SHIFT).filter((entry) => entry.day).map((entry) => entry.day!);
    const withBreak = present.filter((day) => day.sessions.length === 2);
    expect(withBreak.length / present.length).toBeGreaterThan(0.6);
    for (const day of withBreak) {
      const gap = (day.sessions[1]!.checkIn.getTime() - day.sessions[0]!.checkOut.getTime()) / 60_000;
      expect(day.summary.breakMinutes).toBe(Math.floor(gap));
    }
  });

  it('copies the shift onto the day, and a night shift ends the next morning', () => {
    const day = days(4, NIGHT_SHIFT, 60).find((entry) => entry.day)!;
    expect(day.day!.shift).toMatchObject({ minimumMinutes: 450, graceMinutes: 10 });
    expect(day.day!.shift!.start.toISOString()).toBe(`${day.date}T22:00:00.000Z`);
    expect(day.day!.shift!.end.getTime() - day.day!.shift!.start.getTime()).toBe(8 * 3600_000);
    const last = day.day!.sessions.at(-1)!;
    expect(last.checkOut.getTime()).toBeGreaterThan(day.day!.shift!.start.getTime() + 5 * 3600_000);
  });

  it('a flexible shift (no hours) records the times but judges nothing', () => {
    for (const { day } of days(6, null, 200)) {
      if (!day) continue;
      expect(day.shift).toBeNull();
      expect(day.summary).toMatchObject({ lateMinutes: 0, earlyOutMinutes: 0, shortMinutes: 0, overtimeMinutes: 0 });
      expect(day.summary.workedMinutes).toBeGreaterThan(0);
    }
  });

  it('a forgotten check-out is closed by the job at the end of the day', () => {
    const day = buildDemoDay({ employeeId: 3, date: '2026-11-04', times: DAY_SHIFT, graceMinutes: 10, forgot: true })!;
    expect(day.clockStatus).toBe('auto_closed');
    const last = day.sessions.at(-1)!;
    expect(last.source).toBe('auto');
    expect(last.checkOut.toISOString()).toBe('2026-11-05T00:00:00.000Z');
    expect(day.sessions.slice(0, -1).every((session) => session.source === 'clock')).toBe(true);
  });

  it('a forgotten day is never skipped as an absence', () => {
    for (const date of dates(80)) expect(buildDemoDay({ employeeId: 11, date, times: DAY_SHIFT, graceMinutes: 10, forgot: true })).not.toBeNull();
  });
});
