import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { attendanceDayService } from '../../../../src/services/attendance/attendance.day.service.js';
import { attendanceRequestService } from '../../../../src/services/attendance/attendance.request.service.js';
import { attendanceDashboardService } from '../../../../src/services/attendance/attendance.dashboard.service.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/services/attendance/attendance.day.service.js', () => ({
  attendanceDayService: { list: vi.fn(), exportCsv: vi.fn(), get: vi.fn(), create: vi.fn(), editSession: vi.fn(), remove: vi.fn() },
}));
vi.mock('../../../../src/services/attendance/attendance.request.service.js', () => ({
  attendanceRequestService: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), approve: vi.fn(), reject: vi.fn(), bulk: vi.fn() },
}));
vi.mock('../../../../src/services/attendance/attendance.dashboard.service.js', () => ({ attendanceDashboardService: { get: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const days = vi.mocked(attendanceDayService);
const requests = vi.mocked(attendanceRequestService);
const dashboard = vi.mocked(attendanceDashboardService);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...keys: string[]) => keys.map((key) => ({ role_id: 4, key, scope }));
/** Signs in holding only `grant` (no grant = Super Admin). */
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}
const nobody = () => signedIn(grants('own', 'attendance.clock.use'));

const correction = { kind: 'attendance', attendance_date: '2026-12-08', check_in_date: '2026-12-08', check_in_time: '09:00', check_out_date: '2026-12-08', check_out_time: '18:00', description: 'Forgot' };
const overtime = { kind: 'overtime', attendance_date: '2026-12-08', overtime_minutes: 90, description: 'Release' };
const confirmation = { kind: 'confirmation', attendance_date: '2026-12-08', description: 'I was stuck in traffic, the hours are right' };

beforeEach(() => { vi.clearAllMocks(); });

describe('/api/attendance/attendances', () => {
  it('lists with the view and filters, for My Attendances (own) and Attendances (team)', async () => {
    days.list.mockResolvedValue({ data: [], total: 0, page: 1, per_page: 20 });
    const agent = await signedIn(grants('own', 'attendance.my_attendance.view'));
    expect((await agent.get('/api/attendance/attendances?view=own&flag=late&is_validated=false&date_from=2026-12-01')).status).toBe(200);
    expect(days.list.mock.calls[0]![1]).toMatchObject({ view: 'own', flag: 'late', is_validated: 'false', date_from: '2026-12-01', page: 1, per_page: 20 });
    await agent.get('/api/attendance/attendances?view=team&is_validated=false');
    expect(days.list.mock.calls[1]![1]).toMatchObject({ view: 'team', is_validated: 'false' });
    await agent.get('/api/attendance/attendances?view=nonsense&flag=bogus&per_page=9999');
    expect(days.list.mock.calls[2]![1]).toMatchObject({ view: 'team', flag: undefined, per_page: 20 });
  });

  it('needs a view permission to list and the matching permission for every action', async () => {
    const agent = await nobody();
    expect((await agent.get('/api/attendance/attendances')).status).toBe(403);
    expect((await agent.get('/api/attendance/attendances/1')).status).toBe(403);
    expect((await agent.get('/api/attendance/attendances/export')).status).toBe(403);
    expect((await agent.put('/api/attendance/attendances/1/sessions/2').send({ check_in_date: '2026-12-08', check_in_time: '09:00', check_out_date: '2026-12-08', check_out_time: '18:00' })).status).toBe(403);
    expect((await agent.delete('/api/attendance/attendances/1')).status).toBe(403);
    expect(days.list).not.toHaveBeenCalled();
  });

  it('there is no direct confirm: a day is only confirmed by deciding a request', async () => {
    const agent = await signedIn(grants('all', 'attendance.attendance.validate', 'attendance.attendance.edit'));
    expect((await agent.post('/api/attendance/attendances/validate').send({ ids: [1], validated: true })).status).toBe(404);
  });

  it('validates the bodies (HH:MM times) before reaching the service', async () => {
    const agent = await signedIn(grants('all', 'attendance.attendance.edit', 'attendance.attendance.create'));
    expect((await agent.put('/api/attendance/attendances/1/sessions/2').send({ check_in_date: '2026-12-08', check_in_time: '9am', check_out_date: '2026-12-08', check_out_time: '18:00' })).status).toBe(422);
    expect((await agent.post('/api/attendance/attendances').send({ employee_id: 3, attendance_date: 'x' })).status).toBe(422);
  });

  it('HR entering or editing a day passes their user id, so the day is Confirmed by them', async () => {
    days.create.mockResolvedValue({ id: 1 } as never);
    days.editSession.mockResolvedValue({ id: 1 } as never);
    const agent = await signedIn(grants('all', 'attendance.attendance.edit', 'attendance.attendance.create'));
    const times = { check_in_date: '2026-12-08', check_in_time: '09:00', check_out_date: '2026-12-08', check_out_time: '18:00' };
    expect((await agent.post('/api/attendance/attendances').send({ employee_id: 3, attendance_date: '2026-12-08', ...times })).status).toBe(201);
    expect(days.create.mock.calls[0]![2]).toBe(5);
    expect((await agent.put('/api/attendance/attendances/1/sessions/2').send(times)).status).toBe(200);
    expect(days.editSession.mock.calls[0]![4]).toBe(5);
  });

  it('a bad id is a 404 and delete answers 204', async () => {
    days.remove.mockResolvedValue(undefined);
    const agent = await signedIn();
    expect((await agent.get('/api/attendance/attendances/abc')).status).toBe(404);
    expect((await agent.delete('/api/attendance/attendances/3')).status).toBe(204);
    expect(days.remove.mock.calls[0]![1]).toBe(3);
  });

  it('exports a CSV for those who may export', async () => {
    days.exportCsv.mockResolvedValue('a,b');
    const agent = await signedIn(grants('all', 'attendance.attendance.export'));
    const res = await agent.get('/api/attendance/attendances/export?department_id=2');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
  });
});

describe('/api/attendance/requests', () => {
  it('needs the matching permission for each action', async () => {
    const agent = await nobody();
    expect((await agent.get('/api/attendance/requests')).status).toBe(403);
    expect((await agent.post('/api/attendance/requests').send(correction)).status).toBe(403);
    expect((await agent.put('/api/attendance/requests/1').send(correction)).status).toBe(403);
    expect((await agent.delete('/api/attendance/requests/1')).status).toBe(403);
    expect((await agent.post('/api/attendance/requests/1/approve').send({})).status).toBe(403);
    expect((await agent.post('/api/attendance/requests/1/reject').send({ reason: 'no' })).status).toBe(403);
    expect((await agent.post('/api/attendance/requests/bulk-approve').send({ ids: [1] })).status).toBe(403);
  });

  it('an employee (create, no approve) can raise but not decide', async () => {
    requests.create.mockResolvedValue({ id: 7 } as never);
    const agent = await signedIn(grants('own', 'attendance.request.view', 'attendance.request.create'));
    expect((await agent.post('/api/attendance/requests').send(correction)).status).toBe(201);
    expect((await agent.post('/api/attendance/requests').send(overtime)).status).toBe(201);
    expect((await agent.post('/api/attendance/requests').send(confirmation)).status).toBe(201);
    expect((await agent.post('/api/attendance/requests/7/approve').send({})).status).toBe(403);
  });

  it('checks each kind of body: times for a correction, hours for overtime, a description for both', async () => {
    const agent = await signedIn(grants('own', 'attendance.request.create'));
    expect((await agent.post('/api/attendance/requests').send({ ...correction, check_in_time: '25:00' })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ ...correction, description: '  ' })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ ...overtime, overtime_minutes: 0 })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ ...overtime, overtime_minutes: 29 })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ ...overtime, overtime_minutes: 99999 })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ ...overtime, kind: 'something' })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ ...confirmation, description: '   ' })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests').send({ kind: 'confirmation', description: 'x' })).status).toBe(422);
    expect(requests.create).not.toHaveBeenCalled();
  });

  it('lists with kind / status / view and ignores bad values', async () => {
    requests.list.mockResolvedValue({ data: [], total: 0, page: 1, per_page: 20, counts: { requested: 0 } });
    const agent = await signedIn(grants('direct_reports', 'attendance.request.view'));
    await agent.get('/api/attendance/requests?view=team&kind=overtime&status=requested&department_id=4');
    expect(requests.list.mock.calls[0]![1]).toMatchObject({ view: 'team', kind: ['overtime'], status: 'requested', department_id: 4 });
    await agent.get('/api/attendance/requests?kind=attendance,confirmation,bogus');
    expect(requests.list.mock.calls[1]![1]).toMatchObject({ kind: ['attendance', 'confirmation'] });
    await agent.get('/api/attendance/requests?view=x&kind=y&status=z');
    expect(requests.list.mock.calls[2]![1]).toMatchObject({ view: 'own', kind: undefined, status: undefined });
  });

  it('an approver decides: approve with an optional note, reject needs a reason, bulk passes the ids', async () => {
    requests.approve.mockResolvedValue({ id: 7 } as never);
    requests.reject.mockResolvedValue({ id: 7 } as never);
    requests.bulk.mockResolvedValue({ done: 2, skipped: [] });
    const agent = await signedIn(grants('direct_reports', 'attendance.request.approve'));
    expect((await agent.post('/api/attendance/requests/7/approve').send({ reason: 'fine' })).status).toBe(200);
    expect((await agent.post('/api/attendance/requests/7/reject').send({})).status).toBe(422);
    expect((await agent.post('/api/attendance/requests/7/reject').send({ reason: 'Not worked' })).status).toBe(200);
    expect(requests.reject.mock.calls[0]![2]).toBe('Not worked');
    expect((await agent.post('/api/attendance/requests/bulk-approve').send({ ids: [] })).status).toBe(422);
    expect((await agent.post('/api/attendance/requests/bulk-approve').send({ ids: [3, 4] })).status).toBe(200);
    expect(requests.bulk.mock.calls[0]).toEqual([expect.anything(), [3, 4], 'approve', undefined]);
    expect((await agent.post('/api/attendance/requests/bulk-reject').send({ ids: [3] })).status).toBe(200);
  });
});

describe('/api/attendance/dashboard', () => {
  it('needs the dashboard permission and passes the view', async () => {
    dashboard.get.mockResolvedValue({ view: 'team' } as never);
    expect((await (await nobody()).get('/api/attendance/dashboard')).status).toBe(403);
    const agent = await signedIn(grants('direct_reports', 'attendance.dashboard.view'));
    expect((await agent.get('/api/attendance/dashboard?view=own')).status).toBe(200);
    expect(dashboard.get.mock.calls[0]![1]).toEqual({ view: 'own' });
    await agent.get('/api/attendance/dashboard?view=weird');
    expect(dashboard.get.mock.calls[1]![1]).toEqual({ view: 'team' });
  });
});
