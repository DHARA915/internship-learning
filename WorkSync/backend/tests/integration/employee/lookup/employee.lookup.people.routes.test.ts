import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { lookupRepository } from '../../../../src/repositories/employee/employee.lookup.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.lookup.repository.js', () => ({
  lookupRepository: { employeeLookups: vi.fn(), create: vi.fn(), existsIn: vi.fn(), peopleInScope: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(lookupRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...keys: string[]) => keys.map((key) => ({ role_id: 4, key, scope }));
/** Signs in as someone holding only `grant` (no grant = Super Admin). */
async function signedIn(grant?: ReturnType<typeof grants>, employeeId: number | null = 9) {
  const user = adminUser({ id: 5, username: 'daniel', employee_id: employeeId });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'daniel', password: 'admin' });
  return agent;
}

const PEOPLE = { employees: [{ id: 9, department_id: 1, name: 'Hannah Kim (EMP0009)', shift_id: 3, company_id: 1, job_position_id: 7, job_role_id: null, work_type_id: 2, employee_type_id: 1, full_name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, date_joining: '2024-01-10' }], managers: [{ id: 2, department_id: 1, name: 'Daniel Nguyen (EMP0002)' }] };

beforeEach(() => {
  vi.clearAllMocks();
  repo.peopleInScope.mockResolvedValue(PEOPLE);
});

describe('GET /api/lookups/people (who a filter may offer)', () => {
  it('uses the scope the viewer holds for that page’s permission', async () => {
    for (const scope of ['own', 'direct_reports', 'all'] as const) {
      const agent = await signedIn(grants(scope, 'attendance.activity.view'));
      const res = await agent.get('/api/lookups/people?permission=attendance.activity.view');
      expect(res.status).toBe(200);
      expect(res.body).toEqual(PEOPLE);
      expect(repo.peopleInScope).toHaveBeenLastCalledWith({ scope, employeeId: 9 });
    }
  });

  it('the scope depends on the permission asked about, not on another one the viewer holds', async () => {
    const agent = await signedIn([...grants('all', 'payroll.contract.view'), ...grants('direct_reports', 'attendance.activity.view')]);
    await agent.get('/api/lookups/people?permission=payroll.contract.view');
    expect(repo.peopleInScope).toHaveBeenLastCalledWith({ scope: 'all', employeeId: 9 });
    await agent.get('/api/lookups/people?permission=attendance.activity.view');
    expect(repo.peopleInScope).toHaveBeenLastCalledWith({ scope: 'direct_reports', employeeId: 9 });
  });

  it('the contract form offers everyone the viewer looks after, never the viewer: not even a Super Admin gets their own name', async () => {
    const person = (id: number) => ({ ...PEOPLE.employees[0]!, id });
    repo.peopleInScope.mockResolvedValue({ ...PEOPLE, employees: [person(9), person(21), person(22), person(23)] });
    access.ranksOf.mockImplementation(async (ids: number[]) => new Map(ids.map((id) => [id, { 9: 3, 21: 3, 22: 2 }[id] ?? 1])));
    const offered = async (agent: Awaited<ReturnType<typeof signedIn>>, permission: string) => (await agent.get(`/api/lookups/people?permission=${permission}`)).body.employees.map((employee: { id: number }) => employee.id);
    const user = adminUser({ id: 5, username: 'daniel', employee_id: 9 });
    const hrManager = await signedIn(grants('all', 'payroll.contract.create', 'payroll.contract.edit'));
    access.expand.mockResolvedValue({ roles: [{ ...ROLE, key: 'hr_manager' }], grants: grants('all', 'payroll.contract.create', 'payroll.contract.edit') as never, fields: [] });
    users.findById.mockResolvedValue(user);
    expect(await offered(hrManager, 'payroll.contract.create')).toEqual([22, 23]);
    expect(await offered(hrManager, 'payroll.contract.edit')).toEqual([22, 23]);
    expect(await offered(await signedIn(), 'payroll.contract.create')).toEqual([21, 22, 23]);
  });

  it('refuses a permission the viewer does not hold: nobody learns names they cannot see', async () => {
    const agent = await signedIn(grants('own', 'attendance.clock.use'));
    const res = await agent.get('/api/lookups/people?permission=payroll.contract.view');
    expect(res.status).toBe(403);
    expect(repo.peopleInScope).not.toHaveBeenCalled();
  });

  it('a Super Admin gets everyone', async () => {
    const agent = await signedIn(undefined, null);
    expect((await agent.get('/api/lookups/people?permission=payroll.contract.view')).status).toBe(200);
    expect(repo.peopleInScope).toHaveBeenLastCalledWith(expect.objectContaining({ scope: 'all' }));
  });

  it('needs a known permission', async () => {
    const agent = await signedIn(undefined, null);
    expect((await agent.get('/api/lookups/people')).status).toBe(422); // missing: the project's validation answer
    const unknown = await agent.get('/api/lookups/people?permission=not.a.permission');
    expect(unknown.status).toBe(400);
    expect(unknown.body.message).toBe('Unknown permission');
    expect(repo.peopleInScope).not.toHaveBeenCalled();
  });

  it('is behind sign-in', async () => {
    expect((await request(createApp()).get('/api/lookups/people?permission=attendance.activity.view')).status).toBe(401);
  });
});
