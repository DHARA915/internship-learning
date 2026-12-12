import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { assetDashboardRepository } from '../../../../src/repositories/asset/asset.dashboard.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/asset/asset.dashboard.repository.js', () => ({
  assetDashboardRepository: {
    headcount: vi.fn(), holdingCounts: vi.fn(), held: vi.fn(), byCategory: vi.fn(), handoversByMonth: vi.fn(), requestsByStatus: vi.fn(), pendingReturns: vi.fn(), recentReturns: vi.fn(), stock: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(assetDashboardRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };

/** Signs in as employee 3 holding these keys at the given scope; none given = Super Admin (no employee record). */
async function signedIn(scope: 'own' | 'direct_reports' | 'all', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: keys.length ? 3 : null });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const DASH = 'asset.dashboard.view';

beforeEach(() => {
  vi.clearAllMocks();
  repo.headcount.mockResolvedValue(4);
  repo.holdingCounts.mockResolvedValue({ units: 3, people: 2 });
  repo.held.mockResolvedValue([]);
  repo.byCategory.mockResolvedValue([{ name: 'Laptop', count: 3 }]);
  repo.handoversByMonth.mockResolvedValue([{ month: 12, count: 3 }]);
  repo.requestsByStatus.mockResolvedValue({ requested: 2, approved: 3, rejected: 1 });
  repo.pendingReturns.mockResolvedValue(1);
  repo.recentReturns.mockResolvedValue([]);
  repo.stock.mockResolvedValue({ total: 40, available: 30, allocated: 8, damaged: 1, lost: 1 });
});

describe('Asset Dashboard: who sees what', () => {
  it('refuses a login without the permission', async () => {
    expect((await (await signedIn('own', 'asset.my_asset.view')).get('/api/assets/dashboard')).status).toBe(403);
  });

  it('an employee (own scope) gets their own numbers even when the team tab is asked for', async () => {
    const res = await (await signedIn('own', DASH)).get('/api/assets/dashboard?view=team');
    expect(res.status).toBe(200);
    expect(res.body.view).toBe('own');
    expect(res.body.headcount).toBe(1);
    expect(repo.holdingCounts).toHaveBeenCalledWith('own', expect.anything());
    expect(res.body.stock).toBeNull();
    expect(res.body.pending_returns).toBe(1);
  });

  it('a reporting manager (direct reports) gets the team view without stock, waiting requests or pending returns', async () => {
    const res = await (await signedIn('direct_reports', DASH)).get('/api/assets/dashboard?view=team');
    expect(res.body.view).toBe('team');
    expect(res.body.headcount).toBe(4);
    expect(repo.holdingCounts).toHaveBeenCalledWith('team', expect.objectContaining({ scope: 'direct_reports' }));
    expect(res.body).toMatchObject({ stock: null, waiting_requests: null, pending_returns: null });
    expect(repo.stock).not.toHaveBeenCalled();
    expect(repo.pendingReturns).not.toHaveBeenCalled();
  });

  it('HR (all) gets the team view with the stock, the waiting requests and the pending returns', async () => {
    const res = await (await signedIn('all', DASH, 'asset.asset.view', 'asset.asset_request.view', 'asset.return_request.view')).get('/api/assets/dashboard?view=team');
    expect(res.body.view).toBe('team');
    expect(res.body.stock).toMatchObject({ total: 40, available: 30 });
    expect(res.body.waiting_requests).toBe(2);
    expect(res.body.pending_returns).toBe(1);
    expect(res.body.year.handovers).toBe(3);
  });

  it('the own tab is always available, even to HR', async () => {
    const res = await (await signedIn('all', DASH)).get('/api/assets/dashboard?view=own');
    expect(res.body.view).toBe('own');
    expect(repo.stock).not.toHaveBeenCalled();
  });

  it('the Super Admin (no employee record) always gets the company view, even when "own" is asked for', async () => {
    const user = adminUser({ id: 5, username: 'olivia', employee_id: null });
    users.findByLogin.mockResolvedValue(user);
    users.findById.mockResolvedValue(user);
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
    const res = await agent.get('/api/assets/dashboard?view=own');
    expect(res.body.view).toBe('team');
    expect(res.body.stock).not.toBeNull();
  });
});
