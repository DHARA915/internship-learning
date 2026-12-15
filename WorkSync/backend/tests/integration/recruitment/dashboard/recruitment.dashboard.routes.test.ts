import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { recruitmentDashboardRepository } from '../../../../src/repositories/recruitment/recruitment.dashboard.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/recruitment/recruitment.dashboard.repository.js', () => ({
  recruitmentDashboardRepository: {
    openJobCounts: vi.fn(), applicationCounts: vi.fn(), hireCounts: vi.fn(), funnel: vi.fn(), interviewsUpcoming: vi.fn(),
    applicationsByMonth: vi.fn(), upcomingInterviews: vi.fn(), recentHires: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(recruitmentDashboardRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };

async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 3 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const DASH = 'recruitment.dashboard.view';

beforeEach(() => {
  vi.clearAllMocks();
  repo.openJobCounts.mockResolvedValue({ open: 3, draft: 1, closed: 2, published: 2 });
  repo.applicationCounts.mockResolvedValue({ total: 50, this_month: 6 });
  repo.hireCounts.mockResolvedValue({ total: 4, this_month: 1 });
  repo.funnel.mockResolvedValue([{ stage_type: 'initial', count: 10 }, { stage_type: 'hired', count: 4 }]);
  repo.interviewsUpcoming.mockResolvedValue(3);
  repo.applicationsByMonth.mockResolvedValue([{ month: 12, count: 6 }]);
  repo.upcomingInterviews.mockResolvedValue([{ id: 1, candidate_name: 'Jane Doe', recruitment_title: 'Backend Engineer', scheduled_at: '2027-01-10T10:00:00Z', mode: 'video' }]);
  repo.recentHires.mockResolvedValue([{ id: 9, name: 'Sam Lee', recruitment_title: 'QA Engineer', hired_at: '2027-01-02' }]);
});

describe('Recruitment Dashboard', () => {
  it('refuses a login without the permission', async () => {
    expect((await (await signedIn('recruitment.open_job.view')).get('/api/recruitment/dashboard')).status).toBe(403);
  });

  it('gives the company-wide numbers to someone with the permission', async () => {
    const res = await (await signedIn(DASH)).get('/api/recruitment/dashboard');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      open_jobs: { open: 3, draft: 1, closed: 2, published: 2 },
      applications: { total: 50, this_month: 6 },
      hires: { total: 4, this_month: 1 },
      interviews_upcoming: 3,
    });
    expect(res.body.funnel).toEqual([{ stage_type: 'initial', count: 10 }, { stage_type: 'hired', count: 4 }]);
    expect(res.body.upcoming_interviews).toHaveLength(1);
    expect(res.body.recent_hires).toHaveLength(1);
    expect(res.body.year.applications_by_month).toEqual([{ month: 12, count: 6 }]);
  });
});
