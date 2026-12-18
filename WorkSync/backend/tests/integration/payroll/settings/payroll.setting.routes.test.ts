import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { payrollSettingRepository } from '../../../../src/repositories/payroll/payroll.setting.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/payroll/payroll.setting.repository.js', () => ({ payrollSettingRepository: { get: vi.fn(), update: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(payrollSettingRepository);
const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const URL = '/api/payroll/settings';

async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

beforeEach(() => {
  vi.clearAllMocks();
  repo.get.mockResolvedValue({ overtime_multiplier: 1.5, updated_at: '2027-02-06T09:00:00.000Z' });
});

describe('/api/payroll/settings', () => {
  it('requires a session', async () => {
    expect((await request(createApp()).get(URL)).status).toBe(401);
  });

  it('shows the settings to someone who may view them, who cannot change them', async () => {
    const agent = await signedIn('payroll.payroll_setting.view');
    expect((await agent.get(URL)).body.overtime_multiplier).toBe(1.5);
    expect((await agent.put(URL).send({ overtime_multiplier: 2 })).status).toBe(403);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('refuses someone with no payroll settings permission', async () => {
    expect((await (await signedIn('payroll.contract.view')).get(URL)).status).toBe(403);
  });

  it('saves a valid multiplier', async () => {
    const res = await (await signedIn('payroll.payroll_setting.edit')).put(URL).send({ overtime_multiplier: '2.25' });
    expect(res.status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(2.25, 5);
  });

  it.each([[0.5, /below 1/], [6, /above 5/], [1.234, /2 decimals/], ['abc', /number/]])('refuses %s with a clear message', async (value, message) => {
    const res = await (await signedIn('payroll.payroll_setting.edit')).put(URL).send({ overtime_multiplier: value });
    expect(res.status).toBe(422);
    expect(JSON.stringify(res.body)).toMatch(message);
    expect(repo.update).not.toHaveBeenCalled();
  });
});
