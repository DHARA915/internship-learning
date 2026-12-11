import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { leaveDashboardRepository } from '../../../../src/repositories/leave/leave.dashboard.repository.js';
import { holidayRepository } from '../../../../src/repositories/leave/leave.holiday.repository.js';
import { nextHolidays } from '../../../../src/services/leave/leave.dashboard.service.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/leave/leave.dashboard.repository.js', () => ({
  leaveDashboardRepository: { headcount: vi.fn(), onLeave: vi.fn(), starting: vi.fn(), waiting: vi.fn(), daysByType: vi.fn(), daysByMonth: vi.fn(), balancesOf: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.holiday.repository.js', () => ({ holidayRepository: { list: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(leaveDashboardRepository);
const holidays = vi.mocked(holidayRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
/** Signs in as employee 3 with these grants ([key, scope]). */
async function signedIn(...grants: [string, string][]) {
  const user = adminUser({ id: 5, username: 'daniel', employee_id: 3 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: grants.map(([key, scope]) => ({ role_id: 4, key, scope })), fields: [] } as never);
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'daniel', password: 'admin' });
  return agent;
}
const LEAVE = { employee_name: 'Hannah Kim', badge_id: 'EMP0009', leave_type: 'Annual Leave', start_date: '2026-12-10', end_date: '2026-12-11', days: 2 };

beforeEach(() => {
  vi.clearAllMocks();
  repo.headcount.mockResolvedValue(6);
  repo.onLeave.mockResolvedValue([LEAVE]);
  repo.starting.mockResolvedValue([]);
  repo.waiting.mockResolvedValue(2);
  repo.daysByType.mockResolvedValue([{ name: 'Annual Leave', days: 3 }, { name: 'Sick Leave', days: 1 }]);
  repo.daysByMonth.mockResolvedValue([{ month: 3, days: 4 }]);
  repo.balancesOf.mockResolvedValue([{ leave_type: 'Annual Leave', total_days: 20, used_days: 3 }]);
  holidays.list.mockResolvedValue([]);
});

describe('Leave Dashboard', () => {
  it('refuses a user without the dashboard permission', async () => {
    expect((await (await signedIn(['leave.leave_balance.view', 'own'])).get('/api/leave/dashboard')).status).toBe(403);
  });

  it('own scope always shows my own numbers, with my balances', async () => {
    const res = await (await signedIn(['leave.dashboard.view', 'own'])).get('/api/leave/dashboard?view=team');
    expect(res.status).toBe(200);
    expect(res.body.view).toBe('own');
    expect(repo.headcount).toHaveBeenCalledWith('own', expect.anything());
    expect(res.body.balances).toEqual([{ leave_type: 'Annual Leave', total_days: 20, used_days: 3, available_days: 17 }]);
    expect(res.body.year.days_taken).toBe(4);
  });

  it('a manager sees the team, and the requests waiting for them', async () => {
    const res = await (await signedIn(['leave.dashboard.view', 'direct_reports'], ['leave.leave_request.view', 'direct_reports'])).get('/api/leave/dashboard?view=team');
    expect(res.body.view).toBe('team');
    expect(res.body.headcount).toBe(6);
    expect(res.body.on_leave_today.count).toBe(1);
    expect(res.body.waiting_requests).toBe(2);
    expect(res.body.balances).toEqual([]);
    expect(repo.balancesOf).not.toHaveBeenCalled();
  });

  it('shows no waiting requests to someone who cannot decide them', async () => {
    const res = await (await signedIn(['leave.dashboard.view', 'all'])).get('/api/leave/dashboard?view=team');
    expect(res.body.waiting_requests).toBe(0);
    expect(repo.waiting).not.toHaveBeenCalled();
  });

  it('the own tab of a manager is still available', async () => {
    const res = await (await signedIn(['leave.dashboard.view', 'direct_reports'])).get('/api/leave/dashboard?view=own');
    expect(res.body.view).toBe('own');
    expect(repo.balancesOf).toHaveBeenCalledWith(3);
  });

  it('counts the leave starting this week out of the next 30 days', async () => {
    const soon = new Date(); soon.setDate(soon.getDate() + 2); const later = new Date(); later.setDate(later.getDate() + 20);
    const iso = (date: Date) => date.toISOString().slice(0, 10);
    repo.starting.mockResolvedValue([{ ...LEAVE, start_date: iso(soon) }, { ...LEAVE, start_date: iso(later) }]);
    const res = await (await signedIn(['leave.dashboard.view', 'all'])).get('/api/leave/dashboard?view=team');
    expect(res.body.upcoming).toHaveLength(2);
    expect(res.body.starting_this_week).toBe(1);
  });
});

describe('next holidays', () => {
  const row = (patch: Record<string, unknown>) => ({ id: 1, name: 'Day', start_date: '2026-01-01', end_date: '2026-01-01', is_recurring: false, is_for_all: true, company_id: null, company_name: null, description: null, days: 1, audience_count: 0, ...patch });
  it('uses the next occurrence of a recurring holiday, in date order', () => {
    const result = nextHolidays([row({ name: 'Christmas', start_date: '2025-12-25', end_date: '2025-12-25', is_recurring: true }), row({ name: 'New Year', start_date: '2026-01-01', is_recurring: true }), row({ name: 'Old', start_date: '2020-03-01' })] as never, '2026-12-10');
    expect(result.map((holiday) => `${holiday.name} ${holiday.start_date}`)).toEqual(['Christmas 2026-12-25', 'New Year 2027-01-01']);
  });
  it('skips holidays that are not for everyone', () => {
    expect(nextHolidays([row({ start_date: '2027-05-01', is_for_all: false })] as never, '2026-12-10')).toEqual([]);
  });
  it('keeps a multi-day holiday while it is still running', () => {
    expect(nextHolidays([row({ name: 'Break', start_date: '2026-12-08', days: 5 })] as never, '2026-12-10').map((holiday) => holiday.end_date)).toEqual(['2026-12-12']);
  });
});
