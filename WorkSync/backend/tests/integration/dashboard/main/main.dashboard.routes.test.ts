import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/services/employee/employee.dashboard.service.js', () => ({ employeeDashboardService: { get: vi.fn(async () => ({ from: 'employee' })) } }));
vi.mock('../../../../src/services/project/project.dashboard.service.js', () => ({ projectDashboardService: { get: vi.fn(async () => ({ from: 'project' })) } }));
vi.mock('../../../../src/repositories/dashboard/main.dashboard.repository.js', () => ({ mainDashboardRepository: { birthdaysOn: vi.fn(async () => []), assetCategories: vi.fn(async () => []) } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...keys: string[]) => keys.map((currentKeys) => ({ role_id: 4, key: currentKeys, scope }));
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

describe('/api/main-dashboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('company view for HR (scope all): the modules they may open, null for the rest', async () => {
    const res = await (await signedIn(grants('all', 'employee.dashboard.view', 'project.dashboard.view'))).get('/api/main-dashboard');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ view: 'company', employee: { from: 'employee' }, project: { from: 'project' }, attendance: null, leave: null, assets: null, payroll: null, recruitment: null, birthdays: null, asset_categories: null });
  });

  it('team view for a manager (scope direct_reports)', async () => {
    const res = await (await signedIn(grants('direct_reports', 'employee.dashboard.view'))).get('/api/main-dashboard');
    expect(res.body.view).toBe('team');
  });

  it('personal view for an employee (scope own)', async () => {
    const res = await (await signedIn(grants('own', 'employee.dashboard.view'))).get('/api/main-dashboard');
    expect(res.body.view).toBe('personal');
  });

  it('needs the dashboard permission', async () => {
    expect((await (await signedIn(grants('own', 'employee.shift_request.view'))).get('/api/main-dashboard')).status).toBe(403);
  });
});
