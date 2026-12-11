import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';
import { createFakeClockRepository, dayShift } from '../../../helpers/attendanceClockFake.js';
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => ({ leaveAttendanceService: { daysBetween: vi.fn(async () => []), on: vi.fn(async () => null) } }));

// The shifts' hours are read in the company's time zone; the tests fix it so they pass on any machine.
vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });

const fake = vi.hoisted(() => ({ repo: null as unknown as ReturnType<typeof createFakeClockRepository> }));
vi.mock('../../../../src/repositories/attendance/attendance.clock.repository.js', () => ({
  attendanceClockRepository: new Proxy({}, { get: (_target, property) => (fake.repo as unknown as Record<string | symbol, unknown>)[property] }),
}));
vi.mock('../../../../src/repositories/employee/employee.shiftRoster.repository.js', () => ({
  shiftRosterRepository: { requests: vi.fn(async () => []), rotations: vi.fn(async () => []), overrides: vi.fn(async () => []) },
}));

const { attendanceClockService: clock } = await import('../../../../src/services/attendance/attendance.clock.service.js');

const FIELDS = { personal: 'hidden', sensitive: 'hidden' } as const;
const employeeAccess = (employeeId: number | null = 9, grants: Record<string, string> = { 'attendance.clock.use': 'own' }): ResolvedAccess =>
  ({ employeeId, all: false, roles: [], grants, fields: FIELDS }) as ResolvedAccess;
const at = (time: string, date = '2026-12-09') => new Date(`${date}T${time}:00Z`);

beforeEach(() => { fake.repo = createFakeClockRepository({ shift: dayShift() }); });

describe('a clean day confirms itself when it closes', () => {
  const day = () => fake.repo.state.attendances[0]!;

  it('on time, full hours, own punches, no request waiting: confirmed at check-out', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    expect(day().is_validated).toBe(false); // still running
    await clock.checkOut(employeeAccess(), at('18:00'));
    expect(day()).toMatchObject({ clock_status: 'closed', is_validated: true, validated_at: at('18:00'), validated_by: null });
  });

  it('late, early out or short: stays pending for a manager', async () => {
    await clock.checkIn(employeeAccess(), at('09:30'));
    await clock.checkOut(employeeAccess(), at('18:00'));
    expect(day()).toMatchObject({ late_minutes: 30, is_validated: false });
    fake.repo = createFakeClockRepository({ shift: dayShift() });
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('16:00'));
    expect(day().is_validated).toBe(false);
  });

  it('overtime alone does not stop it: it only counts through its own request', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('20:00'));
    expect(day()).toMatchObject({ overtime_minutes: 180, is_validated: true });
  });

  it('a request waiting for the day, or hours changed by hand, keeps it pending', async () => {
    fake.repo.state.waitingRequest = true;
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('18:00'));
    expect(day().is_validated).toBe(false);
    fake.repo = createFakeClockRepository({ shift: dayShift() });
    await clock.checkIn(employeeAccess(), at('09:00'));
    day().source = 'request';
    await clock.checkOut(employeeAccess(), at('18:00'));
    expect(day().is_validated).toBe(false);
  });

  it('checking in again reopens the day: it is pending until the next check-out decides', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('18:00'));
    expect(day().is_validated).toBe(true);
    await clock.checkIn(employeeAccess(), at('18:30'));
    expect(day()).toMatchObject({ clock_status: 'working', is_validated: false, validated_at: null });
    await clock.checkOut(employeeAccess(), at('19:00'));
    expect(day().is_validated).toBe(true);
  });

  it('a day the hourly job closed (nobody checked out) always waits for a person', async () => {
    await clock.checkIn(employeeAccess(), at('09:00', '2026-12-08'));
    await clock.closeForgotten(at('10:00', '2026-12-10'));
    expect(day()).toMatchObject({ clock_status: 'auto_closed', is_validated: false });
  });
});

describe('who may use the clock', () => {
  it('needs the clock permission and an employee profile (Super Admin has none)', async () => {
    await expect(clock.state(employeeAccess(9, {}))).rejects.toMatchObject({ statusCode: 403 });
    await expect(clock.checkIn(employeeAccess(null))).rejects.toMatchObject({ statusCode: 403 });
    await expect(clock.checkIn({ employeeId: null, all: true, roles: [], grants: {}, fields: FIELDS } as ResolvedAccess)).rejects.toMatchObject({ statusCode: 403 });
  });

  it('an archived employee cannot check in', async () => {
    fake.repo = createFakeClockRepository({ shift: dayShift(), employeeActive: false });
    await expect(clock.checkIn(employeeAccess(), at('09:00'))).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('check in and check out', () => {
  it('starts not started, runs after check-in, and closes with the day totals', async () => {
    expect((await clock.state(employeeAccess(), at('08:00'))).status).toBe('not_started');

    const running = await clock.checkIn(employeeAccess(), at('09:00'));
    expect(running).toMatchObject({ status: 'running', attendance_date: '2026-12-09', since: at('09:00').toISOString(), sessions: 1, worked_seconds: 0 });
    expect((await clock.state(employeeAccess(), at('11:30'))).worked_seconds).toBe(2.5 * 3600);

    const closed = await clock.checkOut(employeeAccess(), at('17:30'));
    expect(closed).toMatchObject({ status: 'checked_out', since: null, worked_seconds: 8.5 * 3600, last_out: at('17:30').toISOString() });
    expect(fake.repo.state.attendances[0]).toMatchObject({ worked_minutes: 510, break_minutes: 0, late_minutes: 0, early_out_minutes: 30, short_minutes: 0, overtime_minutes: 30, ot_status: 'none', clock_status: 'closed' });
  });

  it('copies the shift onto the day and flags a late check-in', async () => {
    await clock.checkIn(employeeAccess(), at('09:30'));
    expect(fake.repo.state.attendances[0]).toMatchObject({ shift_id: 1, minimum_minutes: 480, grace_minutes: 10, late_minutes: 30, shift_start: at('09:00'), shift_end: at('18:00') });
  });

  it('only one session can run: a second check-in is refused, and so is a check-out with nothing running', async () => {
    await expect(clock.checkOut(employeeAccess(), at('09:00'))).rejects.toMatchObject({ statusCode: 409, message: 'You are not checked in' });
    await clock.checkIn(employeeAccess(), at('09:00'));
    await expect(clock.checkIn(employeeAccess(), at('09:05'))).rejects.toMatchObject({ statusCode: 409 });
    expect(fake.repo.state.activities).toHaveLength(1);
  });

  it('a second session on the same day adds up, and the gap between them is the break', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('13:00'));
    const again = await clock.checkIn(employeeAccess(), at('14:00'));
    expect(again).toMatchObject({ status: 'running', sessions: 2, break_minutes: 60, first_in: at('09:00').toISOString() });
    const closed = await clock.checkOut(employeeAccess(), at('18:00'));
    expect(closed).toMatchObject({ worked_seconds: 8 * 3600, break_minutes: 60, sessions: 2 });
    expect(fake.repo.state.attendances).toHaveLength(1);
    expect(fake.repo.state.attendances[0]).toMatchObject({ worked_minutes: 480, break_minutes: 60, overtime_minutes: 0, short_minutes: 0, ot_status: 'none' });
  });

  it('a short day is flagged short and early out', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('16:00'));
    expect(fake.repo.state.attendances[0]).toMatchObject({ worked_minutes: 420, short_minutes: 60, early_out_minutes: 120, overtime_minutes: 0 });
  });

  it('two presses at the same instant: the database rule is reported as already checked in', async () => {
    fake.repo.transaction = async () => { throw Object.assign(new Error('duplicate key'), { code: '23505' }); };
    await expect(clock.checkIn(employeeAccess(), at('09:00'))).rejects.toMatchObject({ statusCode: 409 });
  });

  it('a day without a shift still records the times, with no late, short or overtime', async () => {
    fake.repo = createFakeClockRepository({ shift: null, regularShiftId: null });
    await clock.checkIn(employeeAccess(), at('10:00'));
    await clock.checkOut(employeeAccess(), at('20:00'));
    expect(fake.repo.state.attendances[0]).toMatchObject({ shift_id: null, worked_minutes: 600, late_minutes: 0, short_minutes: 0, overtime_minutes: 0 });
  });

  it('a clock that runs behind never makes a negative session: it is refused like any too-short one', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await expect(clock.checkOut(employeeAccess(), at('08:59'))).rejects.toMatchObject({ statusCode: 409 });
    expect(fake.repo.state.activities[0]!.check_out_at).toBeNull();
  });

  it('a check-out seconds after the check-in is refused (a double click is not work); 1 and 5 minutes are real entries', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    const tooSoon = new Date(at('09:00').getTime() + 1000);
    await expect(clock.checkOut(employeeAccess(), tooSoon)).rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining('less than 1 minute') });
    expect(fake.repo.state.activities[0]!.check_out_at).toBeNull(); // still running, nothing was saved
    await clock.checkOut(employeeAccess(), at('09:05'));
    expect(fake.repo.state.activities[0]!.check_out_at).toEqual(at('09:05'));
    await clock.checkIn(employeeAccess(), at('09:10'));
    await clock.checkOut(employeeAccess(), at('09:11'));
    expect(fake.repo.state.activities[1]!.check_out_at).toEqual(at('09:11'));
  });
});

describe('logging out', () => {
  it('is refused while a session is running, and allowed otherwise', async () => {
    await expect(clock.assertCanLogout(9)).resolves.toBeUndefined();
    await clock.checkIn(employeeAccess(), at('09:00'));
    await expect(clock.assertCanLogout(9)).rejects.toMatchObject({ statusCode: 409, message: 'You are still checked in. Check out first, then log out.' });
    await expect(clock.assertCanLogout(null)).resolves.toBeUndefined();
    await expect(clock.assertCanLogout(10)).resolves.toBeUndefined();
    await clock.checkOut(employeeAccess(), at('18:00'));
    await expect(clock.assertCanLogout(9)).resolves.toBeUndefined();
  });
});

describe('the hourly job', () => {
  it('closes a forgotten session at the end of its day, marks the day auto-closed, and a second run does nothing', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    expect(await clock.closeForgotten(at('23:00'))).toEqual({ closed: 0 }); // the day is not over yet
    expect(await clock.closeForgotten(at('00:30', '2026-12-10'))).toEqual({ closed: 1 });
    expect(fake.repo.state.activities[0]).toMatchObject({ check_out_at: at('00:00', '2026-12-10'), source: 'auto' });
    expect(fake.repo.state.attendances[0]).toMatchObject({ clock_status: 'auto_closed', last_out: at('00:00', '2026-12-10') });
    expect(await clock.closeForgotten(at('05:00', '2026-12-10'))).toEqual({ closed: 0 });
  });

  it('uses the shift’s automatic check-out time when it has one', async () => {
    fake.repo = createFakeClockRepository({ shift: dayShift({ auto_checkout: true, auto_checkout_time: '19:00' }) });
    await clock.checkIn(employeeAccess(), at('09:00'));
    expect(await clock.closeForgotten(at('18:59'))).toEqual({ closed: 0 });
    expect(await clock.closeForgotten(at('19:00'))).toEqual({ closed: 1 });
    expect(fake.repo.state.activities[0]!.check_out_at).toEqual(at('19:00'));
    expect(fake.repo.state.attendances[0]).toMatchObject({ clock_status: 'auto_closed', worked_minutes: 600, overtime_minutes: 120 });
  });

  it('an automatic check-out time before the check-in is ignored (the end of the day is used)', async () => {
    fake.repo = createFakeClockRepository({ shift: dayShift({ auto_checkout: true, auto_checkout_time: '19:00' }) });
    await clock.checkIn(employeeAccess(), at('21:00'));
    expect(await clock.closeForgotten(at('23:00'))).toEqual({ closed: 0 });
    expect(await clock.closeForgotten(at('01:00', '2026-12-10'))).toEqual({ closed: 1 });
  });

  it('the employee sees a notice about the closed day, and can check in again the next day', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.closeForgotten(at('00:30', '2026-12-10'));
    const state = await clock.state(employeeAccess(), at('08:00', '2026-12-10'));
    expect(state).toMatchObject({ status: 'not_started', auto_closed: { attendance_date: '2026-12-09', closed_at: at('00:00', '2026-12-10').toISOString(), closed_label: '10 Dec, 00:00' } });
    expect((await clock.checkIn(employeeAccess(), at('09:00', '2026-12-10'))).status).toBe('running');
    expect(fake.repo.state.attendances).toHaveLength(2);
  });

  it('a session the employee closed in the meantime is left alone', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    const sessions = await fake.repo.openSessions();
    await clock.checkOut(employeeAccess(), at('18:00'));
    fake.repo.openSessions = async () => sessions;
    expect(await clock.closeForgotten(at('01:00', '2026-12-10'))).toEqual({ closed: 0 });
    expect(fake.repo.state.attendances[0]!.clock_status).toBe('closed');
  });
});

describe('a confirmed day is locked', () => {
  it('cannot be reopened by checking in again once a manager (or an approved request) confirmed it', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('18:00'));
    Object.assign(fake.repo.state.attendances[0]!, { is_validated: true, validated_by: 4 });
    await expect(clock.checkIn(employeeAccess(), at('19:00'))).rejects.toThrow(/already confirmed/);
    expect(fake.repo.state.attendances[0]).toMatchObject({ is_validated: true, validated_by: 4 });
  });

  it('a day that confirmed itself at check-out can still be continued (no person confirmed it)', async () => {
    await clock.checkIn(employeeAccess(), at('09:00'));
    await clock.checkOut(employeeAccess(), at('18:00'));
    await clock.checkIn(employeeAccess(), at('19:00'));
    expect(fake.repo.state.attendances[0]).toMatchObject({ clock_status: 'working', is_validated: false });
  });
});
