import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { organizationRepository } from '../../../../src/repositories/settings/settings.organization.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/settings/settings.organization.repository.js', () => ({
  orgLabel: (text: string) => ({ companies: 'Company', departments: 'Department', 'job-positions': 'Job position', 'job-roles': 'Job role' })[text],
  organizationRepository: {
    list: vi.fn(), findById: vi.fn(), findNames: vi.fn(), create: vi.fn(), update: vi.fn(), clearHq: vi.fn(),
    usage: vi.fn(async () => new Map()), remove: vi.fn(), activeEmployeeExists: vi.fn(async () => true),
    blockedCounts: vi.fn(async () => []), audienceUsage: vi.fn(async () => ({ holidays: [], policies: [], restrictedPeriods: [] })),
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({})),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(organizationRepository);

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('/api/organization/:type', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
  });

  it('requires a session and a known list', async () => {
    expect((await request(createApp()).get('/api/organization/departments')).status).toBe(401);
    expect((await (await signedIn()).get('/api/organization/planets')).status).toBe(404);
  });

  it('lists with search and order', async () => {
    repo.list.mockResolvedValue([{ id: 1, name: 'Sales' }] as never);
    const res = await (await signedIn()).get('/api/organization/departments?search=sa&order=desc');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([{ id: 1, name: 'Sales' }]);
    expect(repo.list).toHaveBeenCalledWith('departments', { search: 'sa', order: 'desc' });
  });

  it('validates required fields per list', async () => {
    const agent = await signedIn();
    const dept = await agent.post('/api/organization/departments').send({ name: '  ' });
    expect(dept.status).toBe(422);
    expect(dept.body.errors.name).toMatch(/required/);
    const pos = await agent.post('/api/organization/job-positions').send({ name: 'Analyst', department_id: '' });
    expect(pos.body.errors.department_id).toMatch(/Department is required/);
    const company = await agent.post('/api/organization/companies').send({ name: 'X', zip: '12#4' });
    expect(company.body.errors.zip).toBeDefined();
  });

  it('rejects an inactive department manager', async () => {
    repo.activeEmployeeExists.mockResolvedValue(false);
    const res = await (await signedIn()).post('/api/organization/departments').send({ name: 'Ops', manager_id: 4 });
    expect(res.status).toBe(422);
    expect(res.body.errors.manager_id).toMatch(/active employee/);
  });

  it('creates a company and moves the headquarters flag to it', async () => {
    repo.create.mockResolvedValue(7);
    repo.findById.mockResolvedValue({ id: 7, name: 'Acme' } as never);
    const res = await (await signedIn()).post('/api/organization/companies').send({ name: ' Acme ', is_hq: true, city: '' });
    expect(res.status).toBe(201);
    expect(repo.clearHq).toHaveBeenCalledWith(null, {});
    expect(repo.create).toHaveBeenCalledWith('companies', expect.objectContaining({ name: 'Acme', is_hq: true, city: null }), {});
  });

  it('updates and returns 404 for a missing row', async () => {
    repo.findById.mockResolvedValueOnce(undefined as never);
    const agent = await signedIn();
    expect((await agent.put('/api/organization/job-roles/9').send({ name: 'Lead', job_position_id: 2 })).status).toBe(404);
    repo.findById.mockResolvedValue({ id: 9, name: 'Lead' } as never);
    repo.update.mockResolvedValue(true);
    const response = await agent.put('/api/organization/job-roles/9').send({ name: 'Tech Lead', job_position_id: 2 });
    expect(response.status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith('job-roles', 9, { name: 'Tech Lead', job_position_id: 2 }, {});
  });

  it('reports what blocks a department, and the holidays, policies and restricted periods it would come off of, for the delete-confirmation dialog', async () => {
    repo.findNames.mockResolvedValue([{ id: 1, name: 'Operations' }]);
    repo.blockedCounts.mockResolvedValue([{ key: 'employee_work_info', label: 'Employees', count: 2 }, { key: 'job_positions', label: 'Job positions', count: 0 }, { key: 'employee_contracts', label: 'Contracts', count: 0 }]);
    repo.audienceUsage.mockResolvedValue({ holidays: ['Founders Day'], policies: [], restrictedPeriods: ['Year-End Freeze'] });
    const res = await (await signedIn()).get('/api/organization/departments/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: 'Operations',
      blocked: [{ key: 'employee_work_info', label: 'Employees', count: 2 }, { key: 'job_positions', label: 'Job positions', count: 0 }, { key: 'employee_contracts', label: 'Contracts', count: 0 }],
      related: [
        { key: 'holidays', label: 'Holidays', count: 1, items: [{ label: 'Founders Day' }] },
        { key: 'policies', label: 'Policies', count: 0, items: [] },
        { key: 'restricted_periods', label: 'Restricted Periods', count: 1, items: [{ label: 'Year-End Freeze' }] },
      ],
      blocked_hint: 'Move or remove them first, then delete.',
    });
    expect(repo.audienceUsage).toHaveBeenCalledWith('departments', [1]);
  });
  it('reports no audience breakdown for companies and job roles, which are never in one', async () => {
    repo.findNames.mockResolvedValue([{ id: 1, name: 'Acme Inc' }]);
    const res = await (await signedIn()).get('/api/organization/companies/1/usage');
    expect(res.body.related).toEqual([]);
  });
  it('404s a usage request for a row that no longer exists', async () => {
    repo.findNames.mockResolvedValue([]);
    expect((await (await signedIn()).get('/api/organization/departments/99/usage')).status).toBe(404);
  });
  it('refuses to delete anything still in use and says where it is used', async () => {
    repo.findNames.mockResolvedValue([{ id: 1, name: 'Operations' }, { id: 2, name: 'Legal' }]);
    repo.usage.mockResolvedValue(new Map([[1, ['2 employees', '1 job position']]]));
    const res = await (await signedIn()).post('/api/organization/departments/bulk-delete').send({ ids: [1, 2] });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('"Operations" is used by 2 employees and 1 job position. Move or remove them first, then delete.');
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('deletes unused rows', async () => {
    repo.findNames.mockResolvedValue([{ id: 2, name: 'Legal' }]);
    repo.usage.mockResolvedValue(new Map());
    repo.remove.mockResolvedValue(1);
    const res = await (await signedIn()).delete('/api/organization/departments/2');
    expect(res.body).toEqual({ deleted: 1 });
    expect(repo.remove).toHaveBeenCalledWith('departments', [2]);
  });

  it('lets a view-only role list but not change anything', async () => {
    access.expand.mockResolvedValue({
      roles: [{ id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false }],
      grants: [{ role_id: 4, key: 'settings.company.view', scope: 'all' }], fields: [],
    });
    repo.list.mockResolvedValue([] as never);
    const agent = await signedIn();
    expect((await agent.get('/api/organization/companies')).status).toBe(200);
    expect((await agent.post('/api/organization/companies').send({ name: 'X' })).status).toBe(403);
    expect((await agent.delete('/api/organization/companies/1')).status).toBe(403);
    // "Create New" in the employee form follows the same permission.
    expect((await agent.post('/api/lookups/departments').send({ name: 'X' })).status).toBe(403);
    // Each page has its own permission.
    expect((await agent.get('/api/organization/departments')).status).toBe(403);
  });
});
