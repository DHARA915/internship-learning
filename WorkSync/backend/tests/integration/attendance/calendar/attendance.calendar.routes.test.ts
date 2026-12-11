import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { attendanceCalendarService } from '../../../../src/services/attendance/attendance.calendar.service.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/services/attendance/attendance.calendar.service.js', () => ({ attendanceCalendarService: { month: vi.fn(), day: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const calendar = vi.mocked(attendanceCalendarService);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
async function signedIn(keys: string[]) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'own' })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}
beforeEach(() => vi.clearAllMocks());

describe('/api/attendance/calendar', () => {
  it('needs the calendar permission', async () => {
    const agent = await signedIn(['attendance.clock.use']);
    expect((await agent.get('/api/attendance/calendar')).status).toBe(403);
    expect((await agent.get('/api/attendance/calendar/day?date=2026-12-08')).status).toBe(403);
  });

  it('passes the month, the view and the filters; a bad month or view falls back to the defaults', async () => {
    calendar.month.mockResolvedValue({ month: '2026-12', view: 'own', days: [] });
    const agent = await signedIn(['attendance.calendar.view']);
    expect((await agent.get('/api/attendance/calendar?month=2026-11&view=team&employee_id=3&department_id=4')).status).toBe(200);
    expect(calendar.month.mock.calls[0]![1]).toEqual({ month: '2026-11', view: 'team', employee_id: 3, department_id: 4 });
    await agent.get('/api/attendance/calendar?month=nonsense&view=weird');
    expect(calendar.month.mock.calls[1]![1]).toMatchObject({ view: 'own', month: expect.stringMatching(/^\d{4}-\d{2}$/) });
  });

  it('the day list needs a valid date', async () => {
    calendar.day.mockResolvedValue({ date: '2026-12-08', entries: [], on_leave: [] });
    const agent = await signedIn(['attendance.calendar.view']);
    expect((await agent.get('/api/attendance/calendar/day')).status).toBe(422);
    expect((await agent.get('/api/attendance/calendar/day?date=tomorrow')).status).toBe(422);
    expect((await agent.get('/api/attendance/calendar/day?date=2026-12-08&view=team')).status).toBe(200);
    expect(calendar.day.mock.calls[0]![1]).toMatchObject({ date: '2026-12-08', view: 'team' });
  });
});
