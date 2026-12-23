import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDateTime, toLocalDateTime, toMoment } from '@/utils/date';

describe('toLocalDateTime / toMoment', () => {
  beforeEach(() => { vi.stubEnv('TZ', 'Asia/Kolkata'); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('gives the form the same local time the lists print', () => {
    expect(toLocalDateTime('2026-12-24T03:45:00.000Z')).toBe('2026-12-24T09:15');
    expect(formatDateTime('2026-12-24T03:45:00.000Z')).toBe('Dec. 24, 2026, 09:15 AM');
  });

  it('there and back is the same moment, also across midnight', () => {
    expect(toMoment('2026-12-24T09:15')).toBe('2026-12-24T03:45:00.000Z');
    expect(toMoment(toLocalDateTime('2026-12-23T19:30:00.000Z'))).toBe('2026-12-23T19:30:00.000Z');
  });

  it('leaves an unfinished date and time as it is, for the form to refuse', () => {
    expect(toMoment('T')).toBe('T');
  });
});
