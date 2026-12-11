import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { adminUser } from '../../../fixtures/users.js';
import { createFakeClockRepository, dayShift } from '../../../helpers/attendanceClockFake.js';
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => ({ leaveAttendanceService: { daysBetween: vi.fn(async () => []), on: vi.fn(async () => null) } }));

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
const fake = vi.hoisted(() => ({ repo: null as unknown as ReturnType<typeof createFakeClockRepository> }));
vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.shiftRoster.repository.js', () => ({
  shiftRosterRepository: { requests: vi.fn(async () => []), rotations: vi.fn(async () => []), overrides: vi.fn(async () => []) },
}));
vi.mock('../../../../src/repositories/attendance/attendance.clock.repository.js', () => ({
  attendanceClockRepository: new Proxy({}, { get: (_target, property) => (fake.repo as unknown as Record<string | symbol, unknown>)[property] }),
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...keys: string[]) => keys.map((key) => ({ role_id: 4, key, scope }));
/** Signs in as an employee holding only `grant` (no grant = Super Admin). `employeeId` null = a login with no employee profile. */
async function signedIn(grant?: ReturnType<typeof grants>, employeeId: number | null = 9) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: employeeId });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}
const clockUser = () => signedIn(grants('own', 'attendance.clock.use', 'attendance.activity.view'));

beforeEach(() => {
  vi.clearAllMocks();
  fake.repo = createFakeClockRepository({ shift: dayShift() });
});

describe('/api/attendance/clock', () => {
  it('an employee checks in, sees the running clock, is refused a second check-in and a logout, then checks out and logs out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const agent = await clockUser();
    const before = await agent.get('/api/attendance/clock');
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({ status: 'not_started', worked_seconds: 0, sessions: 0 });

    const checkedIn = await agent.post('/api/attendance/clock/check-in');
    expect(checkedIn.status).toBe(200);
    expect(checkedIn.body).toMatchObject({ status: 'running', sessions: 1 });
    expect(typeof checkedIn.body.server_time).toBe('string');

    const again = await agent.post('/api/attendance/clock/check-in');
    expect(again.status).toBe(409);
    expect(again.body.message).toMatch(/already checked in/);

    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(409);
    expect(logout.body.message).toBe('You are still checked in. Check out first, then log out.');
    expect((await agent.get('/api/attendance/clock')).status).toBe(200); // still signed in

    // Seconds after the check-in it is a double click, not a session.
    const tooSoon = await agent.post('/api/attendance/clock/check-out');
    expect(tooSoon.status).toBe(409);
    expect(tooSoon.body.message).toMatch(/less than 1 minute/);
    vi.setSystemTime(Date.now() + 120_000);

    const checkedOut = await agent.post('/api/attendance/clock/check-out');
    expect(checkedOut.status).toBe(200);
    expect(checkedOut.body).toMatchObject({ status: 'checked_out', sessions: 1 });
    expect((await agent.post('/api/attendance/clock/check-out')).status).toBe(409);

    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    vi.useRealTimers();
  });

  it('without the clock permission every clock call is 403', async () => {
    const agent = await signedIn(grants('own', 'attendance.my_attendance.view'));
    expect((await agent.get('/api/attendance/clock')).status).toBe(403);
    expect((await agent.post('/api/attendance/clock/check-in')).status).toBe(403);
    expect((await agent.post('/api/attendance/clock/check-out')).status).toBe(403);
    expect(fake.repo.state.activities).toHaveLength(0);
  });

  it('a Super Admin without an employee profile has no clock', async () => {
    const agent = await signedIn(undefined, null);
    const res = await agent.post('/api/attendance/clock/check-in');
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/no employee profile/);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
  });

  it('is behind sign-in', async () => {
    expect((await request(createApp()).get('/api/attendance/clock')).status).toBe(401);
    expect((await request(createApp()).post('/api/attendance/clock/check-in')).status).toBe(401);
  });

  it('logging out with no session is still allowed', async () => {
    expect((await request(createApp()).post('/api/auth/logout')).status).toBe(204);
  });
});

describe('/api/attendance/activities (the Check-in / Check-out Log)', () => {
  const row = (patch: object = {}) => ({
    id: 1, attendance_id: 3, check_in_at: new Date('2026-12-09T09:00:00Z'), check_out_at: new Date('2026-12-09T13:00:00Z'), source: 'clock', attendance_date: '2026-12-09',
    employee_id: 9, employee_name: 'Hannah Kim', badge_id: 'NTI0009', photo_url: null, ...patch,
  });

  it('lists the sessions with their length, and passes the viewer’s scope to the query', async () => {
    const activities = vi.fn(async () => ({ rows: [row(), row({ id: 2, check_in_at: new Date(Date.now() - 90_000), check_out_at: null })], total: 2 }));
    fake.repo.activities = activities;
    const agent = await signedIn(grants('direct_reports', 'attendance.activity.view'));
    const res = await agent.get('/api/attendance/activities?page=1&per_page=10');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 2, page: 1, per_page: 10 });
    expect(res.body.data[0]).toMatchObject({ id: 1, employee: { id: 9, name: 'Hannah Kim', badge_id: 'NTI0009' }, attendance_date: '2026-12-09', is_open: false, duration_seconds: 4 * 3600, check_in_date: '2026-12-09', check_in_time: '09:00:00', check_out_date: '2026-12-09', check_out_time: '13:00:00' });
    expect(res.body.data[1]).toMatchObject({ is_open: true, check_out_at: null, check_out_date: null, check_out_time: null });
    expect(res.body.data[1].duration_seconds).toBeGreaterThanOrEqual(89);
    expect(activities).toHaveBeenCalledWith(expect.objectContaining({ page: 1, per_page: 10 }), expect.objectContaining({ scope: 'direct_reports', employeeId: 9 }));
  });

  it('needs the log permission', async () => {
    const agent = await signedIn(grants('own', 'attendance.clock.use'));
    expect((await agent.get('/api/attendance/activities')).status).toBe(403);
  });

  it('reads filters, ignores bad values, and keeps paging inside its limits', async () => {
    const activities = vi.fn(async () => ({ rows: [], total: 0 }));
    fake.repo.activities = activities;
    const agent = await signedIn(grants('all', 'attendance.activity.view'));
    const res = await agent.get('/api/attendance/activities?department_id=4&shift_id=abc&date_from=2026-12-01&date_to=tomorrow&name_or_badge=han&per_page=9999&page=0');
    expect(res.status).toBe(200);
    expect(activities).toHaveBeenCalledWith(expect.objectContaining({ department_id: 4, shift_id: undefined, date_from: '2026-12-01', date_to: undefined, name_or_badge: 'han', per_page: 20, page: 1 }), expect.anything());
  });

  it('passes the My Log / Team Log tab to the query and ignores anything else', async () => {
    const activities = vi.fn(async (..._args: unknown[]) => ({ rows: [], total: 0 }));
    fake.repo.activities = activities;
    const agent = await signedIn(grants('direct_reports', 'attendance.activity.view'));
    await agent.get('/api/attendance/activities?view=team');
    await agent.get('/api/attendance/activities?view=own');
    await agent.get('/api/attendance/activities?view=everyone');
    expect(activities.mock.calls.map(([query]) => (query as { view?: string }).view)).toEqual(['team', 'own', undefined]);
  });

  it('a Super Admin sees everyone', async () => {
    const activities = vi.fn(async () => ({ rows: [], total: 0 }));
    fake.repo.activities = activities;
    const agent = await signedIn(undefined, null);
    expect((await agent.get('/api/attendance/activities')).status).toBe(200);
    expect(activities).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ scope: 'all' }));
  });
});
