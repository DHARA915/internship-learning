import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { orgChartRepository } from '../../../../src/repositories/employee/employee.orgChart.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.orgChart.repository.js', () => ({ orgChartRepository: { members: vi.fn() } }));
const users = vi.mocked(userRepository);
const repo = vi.mocked(orgChartRepository);

const member = (id: number, name: string, manager: number | null) => ({ id, name, job_position: 'Engineer', photo_url: null, reporting_manager_id: manager });

describe('GET /api/org-chart', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
  });

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/org-chart')).status).toBe(401);
  });

  it('returns members and only people with reports as managers', async () => {
    repo.members.mockResolvedValue([member(1, 'Adam Admin', null), member(2, 'Emily Carter', 1), member(3, 'Ethan Park', 2), member(4, 'Zoe Anderson', 1)]);
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
    const res = await agent.get('/api/org-chart');
    expect(res.status).toBe(200);
    expect(res.body.managers).toEqual([{ id: 1, name: 'Adam Admin' }, { id: 2, name: 'Emily Carter' }]);
    expect(res.body.members).toHaveLength(4);
  });
});
