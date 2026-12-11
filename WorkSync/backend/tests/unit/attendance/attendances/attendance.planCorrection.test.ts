import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
const state = vi.hoisted(() => ({
  day: undefined as { id: number; clock_status: string } | undefined,
  sessions: [] as { id: number; check_in_at: Date; check_out_at: Date | null; source: string }[],
  clash: undefined as unknown,
}));
vi.mock('../../../../src/repositories/attendance/attendance.clock.repository.js', () => ({ attendanceClockRepository: { attendanceOn: vi.fn(async () => state.day) } }));
vi.mock('../../../../src/repositories/attendance/attendance.day.repository.js', () => ({
  attendanceDayRepository: { sessions: vi.fn(async () => state.sessions), overlapping: vi.fn(async () => state.clash) },
}));
vi.mock('../../../../src/services/attendance/attendance.clock.service.js', () => ({ recompute: vi.fn(), shiftSnapshotOn: vi.fn() }));

const { planDayCorrection } = await import('../../../../src/services/attendance/attendance.correction.js');
const at = (time: string, date = '2026-12-08') => new Date(`${date}T${time}:00Z`);
const now = at('12:00', '2026-12-09');
const session = (id: number, from: string, to: string | null) => ({ id, check_in_at: at(from), check_out_at: to ? at(to) : null, source: 'clock' });
const plan = (checkIn: string, checkOut: string) => planDayCorrection(9, '2026-12-08', { checkIn: at(checkIn), checkOut: at(checkOut) }, now, {} as never);

beforeEach(() => { state.day = undefined; state.sessions = []; state.clash = undefined; });

describe('changing a day’s check-in and check-out', () => {
  it('a day with no attendance gets one new session', async () => {
    expect(await plan('09:00', '18:00')).toEqual([{ sessionId: null, checkIn: at('09:00'), checkOut: at('18:00') }]);
  });

  it('a day with one session changes that session', async () => {
    state.day = { id: 1, clock_status: 'closed' };
    state.sessions = [session(5, '09:40', '18:00')];
    expect(await plan('09:00', '18:30')).toEqual([{ sessionId: 5, checkIn: at('09:00'), checkOut: at('18:30') }]);
  });

  it('a day with a break changes the first check-in and the last check-out and keeps the sessions between (the break stays)', async () => {
    state.day = { id: 1, clock_status: 'closed' };
    state.sessions = [session(5, '09:40', '13:00'), session(6, '14:00', '17:30')];
    expect(await plan('09:00', '18:00')).toEqual([
      { sessionId: 5, checkIn: at('09:00'), checkOut: at('13:00') },
      { sessionId: 6, checkIn: at('14:00'), checkOut: at('18:00') },
    ]);
  });

  it('refuses a check-in after the first check-out and a check-out before the last check-in', async () => {
    state.day = { id: 1, clock_status: 'closed' };
    state.sessions = [session(5, '09:40', '13:00'), session(6, '14:00', '17:30')];
    await expect(plan('13:30', '18:00')).rejects.toMatchObject({ statusCode: 422, message: expect.stringMatching(/before the first check-out \(.*13:00\)/) });
    await expect(plan('09:00', '13:30')).rejects.toMatchObject({ statusCode: 422, message: expect.stringMatching(/after the last check-in \(.*14:00\)/) });
  });

  it('refuses while the employee is still checked in, and any overlap with another session', async () => {
    state.day = { id: 1, clock_status: 'working' };
    await expect(plan('09:00', '18:00')).rejects.toMatchObject({ statusCode: 409 });
    state.day = { id: 1, clock_status: 'closed' };
    state.sessions = [session(5, '09:40', '18:00')];
    state.clash = { id: 99, check_in_at: at('08:00'), check_out_at: at('09:30') };
    await expect(plan('09:00', '18:00')).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('overlaps') });
  });

  it('applies the usual rules to the new times: not the future, not under a minute', async () => {
    await expect(planDayCorrection(9, '2026-12-08', { checkIn: at('09:00'), checkOut: at('09:00') }, now, {} as never)).rejects.toMatchObject({ statusCode: 422 });
    await expect(planDayCorrection(9, '2026-12-09', { checkIn: at('09:00', '2026-12-09'), checkOut: at('13:00', '2026-12-09') }, now, {} as never)).rejects.toMatchObject({ statusCode: 422 });
  });
});
