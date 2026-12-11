import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
vi.mock('../../../../src/repositories/attendance/attendance.day.repository.js', () => ({ attendanceDayRepository: { overlapping: vi.fn(async () => undefined) } }));
vi.mock('../../../../src/repositories/attendance/attendance.clock.repository.js', () => ({ attendanceClockRepository: {} }));
vi.mock('../../../../src/services/attendance/attendance.clock.service.js', () => ({ recompute: vi.fn(), shiftSnapshotOn: vi.fn() }));

const { assertSessionFits } = await import('../../../../src/services/attendance/attendance.correction.js');
const now = new Date('2026-12-09T20:00:00Z');
const run = (checkIn: string, checkOut: string) => assertSessionFits(9, '2026-12-09', { checkIn: new Date(checkIn), checkOut: new Date(checkOut) }, null, now, {} as never);

beforeEach(() => vi.clearAllMocks());

describe('a hand-written check-in / check-out must be a real entry', () => {
  it('accepts 1 minute, 5 minutes and a normal day', async () => {
    await expect(run('2026-12-09T09:00:00Z', '2026-12-09T09:01:00Z')).resolves.toBeTruthy();
    await expect(run('2026-12-09T09:00:00Z', '2026-12-09T09:05:00Z')).resolves.toBeTruthy();
    await expect(run('2026-12-09T09:00:00Z', '2026-12-09T18:00:00Z')).resolves.toBeTruthy();
  });

  it('refuses seconds (the same minute, or 30 seconds), and a check-out before the check-in', async () => {
    await expect(run('2026-12-09T09:00:00Z', '2026-12-09T09:00:00Z')).rejects.toMatchObject({ statusCode: 422 });
    await expect(run('2026-12-09T09:00:00Z', '2026-12-09T09:00:30Z')).rejects.toMatchObject({ statusCode: 422, message: expect.stringContaining('at least 1 minute') });
    await expect(run('2026-12-09T09:10:00Z', '2026-12-09T09:00:00Z')).rejects.toMatchObject({ statusCode: 422 });
  });

  it('still refuses the future and more than 24 hours', async () => {
    await expect(run('2026-12-09T19:00:00Z', '2026-12-09T21:00:00Z')).rejects.toMatchObject({ statusCode: 422 });
    await expect(run('2026-12-08T09:00:00Z', '2026-12-09T20:00:00Z')).rejects.toMatchObject({ statusCode: 422 });
  });
});
