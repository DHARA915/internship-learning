import { describe, expect, it } from 'vitest';
import { dayOf, instantAt, partsOf } from '../../../../src/utils/companyTime.js';

describe('company time zone helpers', () => {
  it('dayOf gives the calendar day in the zone, not in UTC', () => {
    const evening = new Date('2026-12-09T20:00:00Z');
    expect(dayOf(evening, 'UTC')).toBe('2026-12-09');
    expect(dayOf(evening, 'Asia/Kolkata')).toBe('2026-12-10'); // 01:30 the next morning
    expect(dayOf(evening, 'America/New_York')).toBe('2026-12-09');
    expect(dayOf(new Date('2026-12-09T02:00:00Z'), 'America/New_York')).toBe('2026-12-08');
  });

  it('instantAt turns a wall-clock time in the zone into the right instant', () => {
    expect(instantAt('2026-12-09', '09:00', 'UTC').toISOString()).toBe('2026-12-09T09:00:00.000Z');
    expect(instantAt('2026-12-09', '09:00', 'Asia/Kolkata').toISOString()).toBe('2026-12-09T03:30:00.000Z');
    expect(instantAt('2026-12-09', '09:00:30', 'America/New_York').toISOString()).toBe('2026-12-09T14:00:30.000Z');
  });

  it('follows daylight-saving changes', () => {
    // New York switches to summer time on 8 March 2026 at 02:00.
    expect(instantAt('2026-03-07', '09:00', 'America/New_York').toISOString()).toBe('2026-03-07T14:00:00.000Z');
    expect(instantAt('2026-03-08', '09:00', 'America/New_York').toISOString()).toBe('2026-03-08T13:00:00.000Z');
    expect(instantAt('2026-11-01', '09:00', 'America/New_York').toISOString()).toBe('2026-11-01T14:00:00.000Z');
  });

  it('partsOf gives the date and clock time in the zone', () => {
    expect(partsOf(new Date('2026-12-09T20:00:05Z'), 'Asia/Kolkata')).toEqual({ date: '2026-12-10', time: '01:30:05' });
    expect(partsOf(new Date('2026-12-09T00:00:00Z'), 'UTC')).toEqual({ date: '2026-12-09', time: '00:00:00' });
    expect(partsOf(new Date('2026-12-09T23:59:59Z'), 'America/New_York')).toEqual({ date: '2026-12-09', time: '18:59:59' });
  });

  it('dayOf and instantAt agree with each other', () => {
    const instant = instantAt('2026-12-09', '23:30', 'Asia/Kolkata');
    expect(dayOf(instant, 'Asia/Kolkata')).toBe('2026-12-09');
  });
});
