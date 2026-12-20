import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { projectDashboardRepository } from '../../../../src/repositories/project/project.dashboard.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/project/project.dashboard.repository.js', () => ({
  projectDashboardRepository: {
    projectCounts: vi.fn(), taskCounts: vi.fn(), overdueTaskCount: vi.fn(), hoursLogged: vi.fn(), taskStatusBreakdown: vi.fn(),
    hoursByMonth: vi.fn(), upcomingMilestones: vi.fn(), overdueTaskList: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(projectDashboardRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };

async function signedIn(scope: 'all' | 'own', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 3 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const allScope = (...keys: string[]) => signedIn('all', ...keys);
const ownScope = (...keys: string[]) => signedIn('own', ...keys);
const DASH = 'project.dashboard.view';
const CREATE = 'project.project.create';

beforeEach(() => {
  vi.clearAllMocks();
  repo.projectCounts.mockResolvedValue({ active: 2, total: 3 });
  repo.taskCounts.mockResolvedValue({ total: 10, done: 4 });
  repo.overdueTaskCount.mockResolvedValue(2);
  repo.hoursLogged.mockResolvedValue({ this_month: 12, total: 48 });
  repo.taskStatusBreakdown.mockResolvedValue([{ status: 'todo', count: 3 }, { status: 'done', count: 4 }]);
  repo.hoursByMonth.mockResolvedValue([{ month: 2, hours: 12 }]);
  repo.upcomingMilestones.mockResolvedValue([{ id: 1, title: 'Beta release', project_title: 'Website Redesign', due_date: '2027-03-01' }]);
  repo.overdueTaskList.mockResolvedValue([{ id: 7, title: 'Rebuild the careers page', project_title: 'Website Redesign', due_date: '2027-02-01' }]);
});

describe('Project Dashboard', () => {
  it('refuses a login without the permission', async () => {
    expect((await (await allScope('project.project.view')).get('/api/project/dashboard')).status).toBe(403);
  });

  it('gives the company-wide numbers to someone with "all" scope (HR), whatever the tab asks for', async () => {
    const res = await (await allScope(DASH)).get('/api/project/dashboard?view=team');
    expect(res.status).toBe(200);
    expect(res.body.view).toBe('all');
    expect(res.body).toMatchObject({
      projects: { active: 2, total: 3 },
      tasks: { total: 10, done: 4 },
      overdue_tasks: 2,
      hours_logged: { this_month: 12, total: 48 },
    });
    expect(res.body.task_status).toEqual([{ status: 'todo', count: 3 }, { status: 'done', count: 4 }]);
    expect(res.body.upcoming_milestones).toHaveLength(1);
    expect(res.body.overdue_task_list).toHaveLength(1);
    expect(res.body.year.hours_by_month).toEqual([{ month: 2, hours: 12 }]);
    expect(repo.projectCounts).toHaveBeenCalledWith('own', { scope: 'all', employeeId: 3 });
  });

  it('an "own" scope viewer (employee) always gets "own", even if they ask for "team"', async () => {
    const res = await (await ownScope(DASH)).get('/api/project/dashboard?view=team');
    expect(res.status).toBe(200);
    expect(res.body.view).toBe('own');
    expect(repo.projectCounts).toHaveBeenCalledWith('own', { scope: 'own', employeeId: 3 });
  });

  it('a project manager (holds project.create) reaches "team" by asking for it; the default stays "own"', async () => {
    const agent = await ownScope(DASH, CREATE);
    const own = await agent.get('/api/project/dashboard');
    expect(own.body.view).toBe('own');
    const team = await agent.get('/api/project/dashboard?view=team');
    expect(team.body.view).toBe('team');
    expect(repo.projectCounts).toHaveBeenLastCalledWith('team', { scope: 'own', employeeId: 3 });
  });
});
