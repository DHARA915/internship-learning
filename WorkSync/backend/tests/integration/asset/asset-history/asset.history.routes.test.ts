import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { assetHistoryRepository } from '../../../../src/repositories/asset/asset.history.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/asset/asset.history.repository.js', () => ({ assetHistoryRepository: { list: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const history = vi.mocked(assetHistoryRepository);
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

const ROW = {
  id: 1, asset_id: 1, asset_name: 'Dell Latitude 5440', category_name: 'Laptop', serial_no: 'LAP-001', employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null },
  assigned_at: '2026-12-01', returned_at: null, return_condition: null,
};

beforeEach(() => { vi.clearAllMocks(); history.list.mockResolvedValue({ rows: [ROW], total: 1 }); });

describe('Asset History', () => {
  it('lists every hand-over for a viewer, with no return yet shown as empty', async () => {
    const res = await (await signedIn('asset.asset_history.view')).get('/api/assets/history?status=with_employee&search=lap');
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ serial_no: 'LAP-001', returned_at: null, return_condition: null });
    expect(history.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'with_employee', search: 'lap', page: 1 }));
  });

  it('refuses a login without the permission, even one that can request assets', async () => {
    expect((await (await signedIn('asset.my_asset.view')).get('/api/assets/history')).status).toBe(403);
    expect(history.list).not.toHaveBeenCalled();
  });

  it('ignores an unknown status or condition instead of failing', async () => {
    const res = await (await signedIn('asset.asset_history.view')).get('/api/assets/history?status=bogus&condition=bogus');
    expect(res.status).toBe(200);
    expect(history.list).toHaveBeenCalledWith(expect.objectContaining({ status: undefined, condition: undefined }));
  });

  it('an employee_id reaches the list, for the Employee profile\'s Assets tab', async () => {
    const res = await (await signedIn('asset.asset_history.view')).get('/api/assets/history?employee_id=9');
    expect(res.status).toBe(200);
    expect(history.list).toHaveBeenCalledWith(expect.objectContaining({ employee_id: 9 }));
  });
});
