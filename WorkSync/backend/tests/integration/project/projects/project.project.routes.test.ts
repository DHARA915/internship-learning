import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { projectRepository } from '../../../../src/repositories/project/project.project.repository.js';
import { lookupRepository } from '../../../../src/repositories/employee/employee.lookup.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/project/project.project.repository.js', () => ({
  projectRepository: { list: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn(), employeesExist: vi.fn(), isManager: vi.fn() },
}));
vi.mock('../../../../src/repositories/employee/employee.lookup.repository.js', () => ({ lookupRepository: { peopleInScope: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const projects = vi.mocked(projectRepository);
const lookups = vi.mocked(lookupRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'project.project.view';
const CREATE = 'project.project.create';
const EDIT = 'project.project.edit';
const DELETE = 'project.project.delete';

async function signedIn(scope: 'all' | 'own' | 'direct_reports', ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const allScope = (...keys: string[]) => signedIn('all', ...keys);
const ownScope = (...keys: string[]) => signedIn('own', ...keys);

// The signed-in person (employee_id 7) is this project's manager by default — most "rules" tests are about *being* the manager.
const PROJECT = {
  id: 1, title: 'Website Redesign', description: 'Refresh the site', start_date: '2027-02-01', end_date: '2027-04-01',
  status: 'ongoing' as const, manager_ids: [7], member_ids: [8], member_count: 2, created_at: '2027-01-15T09:00:00Z',
};
const FORM = { title: 'Website Redesign', description: 'Refresh the site', start_date: '2027-02-01', end_date: '2027-04-01', status: 'ongoing', member_ids: [8] };

beforeEach(() => {
  vi.clearAllMocks();
  projects.list.mockResolvedValue({ rows: [PROJECT], total: 1 });
  projects.findById.mockResolvedValue(PROJECT);
  projects.create.mockResolvedValue(1);
  projects.usage.mockResolvedValue({ memberCount: 2, taskCount: 0, milestoneCount: 0 });
  projects.employeesExist.mockResolvedValue(new Set([7, 8]));
  projects.isManager.mockResolvedValue(true);
  const person = (id: number, name: string) => ({
    id, name, department_id: null, shift_id: null, company_id: null, job_position_id: null, job_role_id: null, work_type_id: null, employee_type_id: null,
    full_name: name, badge_id: null, photo_url: null, date_joining: null,
  });
  lookups.peopleInScope.mockResolvedValue({ employees: [person(7, 'Daniel Nguyen'), person(8, 'Mia Chen')], managers: [] });
});

describe('Projects: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await allScope(VIEW)).get('/api/project/projects');
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ title: 'Website Redesign' });
    expect((await (await allScope(VIEW)).get('/api/project/projects/1')).status).toBe(200);
    expect((await (await allScope('project.project.create')).get('/api/project/projects')).status).toBe(403);
    expect((await request.agent(createApp()).get('/api/project/projects')).status).toBe(401);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await allScope(VIEW);
    expect((await agent.post('/api/project/projects').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/project/projects/1').send(FORM)).status).toBe(403);
    expect((await agent.delete('/api/project/projects/1')).status).toBe(403);
    expect(projects.create).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await allScope(CREATE)).post('/api/project/projects').send(FORM)).status).toBe(201);
    expect((await (await allScope(EDIT)).put('/api/project/projects/1').send(FORM)).status).toBe(200);
    expect((await (await allScope(DELETE)).delete('/api/project/projects/1')).status).toBe(200);
  });

  it('"own" scope is passed through to the list and get', async () => {
    await (await ownScope(VIEW)).get('/api/project/projects');
    expect(projects.list).toHaveBeenLastCalledWith({ scope: 'own', employeeId: 7 }, expect.any(Object));
    await (await ownScope(VIEW)).get('/api/project/projects/1');
    expect(projects.findById).toHaveBeenLastCalledWith(1, { scope: 'own', employeeId: 7 });
  });

  it('an employee_id reaches the list, for the Employee profile\'s Projects tab — any role holding the view key can ask for it', async () => {
    await (await ownScope(VIEW)).get('/api/project/projects?employee_id=12');
    expect(projects.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ employee_id: 12 }));
  });

  it('reports what deleting a project would affect, for the delete-confirmation dialog', async () => {
    const res = await (await allScope(DELETE)).get('/api/project/projects/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      record_label: 'Website Redesign', blocked: [],
      related: [{ key: 'members', label: 'Members', count: 2 }, { key: 'tasks', label: 'Tasks', count: 0 }, { key: 'milestones', label: 'Milestones', count: 0 }],
    });
  });

  it('refuses the usage check without the delete key, and 404s for a project that no longer exists', async () => {
    expect((await (await allScope(VIEW)).get('/api/project/projects/1/usage')).status).toBe(403);
    projects.findById.mockResolvedValue(undefined);
    expect((await (await allScope(DELETE)).get('/api/project/projects/9/usage')).status).toBe(404);
  });
});

describe('Projects: the Members field offers every active employee, whatever the viewer\'s own "own" scope reaches', () => {
  it('a reporting manager (create at "own" scope) still gets the whole company, not just themselves', async () => {
    const res = await (await ownScope(CREATE, VIEW)).get('/api/project/projects/member-candidates');
    expect(res.status).toBe(200);
    expect(res.body.employees).toMatchObject([{ id: 7, name: 'Daniel Nguyen' }, { id: 8, name: 'Mia Chen' }]);
    expect(lookups.peopleInScope).toHaveBeenCalledWith({ scope: 'all', employeeId: null });
  });

  it('a plain viewer (view only, never creates or edits) can still resolve names for the detail window', async () => {
    expect((await (await allScope(VIEW)).get('/api/project/projects/member-candidates')).status).toBe(200);
  });

  it('refuses someone with neither key', async () => {
    expect((await request.agent(createApp()).get('/api/project/projects/member-candidates')).status).toBe(401);
  });
});

describe('Projects: only the project\'s own manager edits or deletes it', () => {
  it('holding the edit/delete key is not enough: a plain member (isManager false) is refused', async () => {
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope(EDIT)).put('/api/project/projects/1').send(FORM)).status).toBe(403);
    expect((await (await allScope(DELETE)).delete('/api/project/projects/1')).status).toBe(403);
    expect((await (await allScope(DELETE)).get('/api/project/projects/1/usage')).status).toBe(403);
    expect(projects.update).not.toHaveBeenCalled();
    expect(projects.remove).not.toHaveBeenCalled();
  });

  it('the Super Admin bypasses the manager check', async () => {
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope()).put('/api/project/projects/1').send(FORM)).status).toBe(200);
  });
});

describe('Projects: rules', () => {
  it('creates a project and tells open screens to reload; the creator becomes its one manager, the manager field is never sent', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(CREATE)).post('/api/project/projects').send(FORM);
    expect(res.status).toBe(201);
    expect(projects.create).toHaveBeenCalledWith(expect.objectContaining({ title: FORM.title }), 7, [8], 5);
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('the Super Admin (no employee record) cannot create a project — there is nobody to make its manager', async () => {
    const user = adminUser({ id: 9, username: 'root', employee_id: null });
    users.findByLogin.mockResolvedValue(user);
    users.findById.mockResolvedValue(user);
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    const agent = request.agent(createApp());
    await agent.post('/api/auth/login').send({ username: 'root', password: 'admin' });
    const res = await agent.post('/api/project/projects').send(FORM);
    expect(res.status).toBe(403);
    expect(projects.create).not.toHaveBeenCalled();
  });

  it('drops the creator\'s own id from the member list sent (they are already the manager, never both)', async () => {
    await (await allScope(CREATE)).post('/api/project/projects').send({ ...FORM, member_ids: [7, 8] });
    expect(projects.create).toHaveBeenCalledWith(expect.anything(), 7, [8], 5);
  });

  it('refuses an end date before the start date', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/projects').send({ ...FORM, start_date: '2027-05-01', end_date: '2027-04-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.end_date).toMatch(/before the start date/);
    expect(projects.create).not.toHaveBeenCalled();
  });

  it('refuses a member who no longer exists or is inactive', async () => {
    projects.employeesExist.mockResolvedValue(new Set([7]));
    const res = await (await allScope(CREATE)).post('/api/project/projects').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.member_ids).toMatch(/no longer exists or is inactive/);
    expect(projects.create).not.toHaveBeenCalled();
  });

  it('updates a project and tells open screens to reload; the manager\'s own id is never resent as a member', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(EDIT)).put('/api/project/projects/1').send(FORM);
    expect(res.status).toBe(200);
    expect(projects.update).toHaveBeenCalledWith(1, expect.objectContaining({ title: FORM.title }), [8]);
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('refuses to delete a project that no longer exists, and deletes one that does', async () => {
    projects.findById.mockResolvedValue(undefined);
    expect((await (await allScope(DELETE)).delete('/api/project/projects/9')).status).toBe(404);
    projects.findById.mockResolvedValue(PROJECT);
    const res = await (await allScope(DELETE)).delete('/api/project/projects/1');
    expect(res.status).toBe(200);
    expect(projects.remove).toHaveBeenCalledWith(1);
  });

  it('a project that no longer exists answers 404 on get and update', async () => {
    projects.findById.mockResolvedValue(undefined);
    expect((await (await allScope(VIEW)).get('/api/project/projects/9')).status).toBe(404);
    expect((await (await allScope(EDIT)).put('/api/project/projects/9').send(FORM)).status).toBe(404);
  });
});

describe('Projects: start and end date must be today or later', () => {
  it('refuses to create a project with a past start or end date', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/projects').send({ ...FORM, start_date: '2020-01-01', end_date: '2020-02-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.start_date).toMatch(/in the past/);
    expect(res.body.errors.end_date).toMatch(/in the past/);
    expect(projects.create).not.toHaveBeenCalled();
  });

  it('refuses to change a project\'s start or end date to a new past date', async () => {
    projects.findById.mockResolvedValue({ ...PROJECT, start_date: '2020-01-01', end_date: '2020-02-01' });
    const res = await (await allScope(EDIT)).put('/api/project/projects/1').send({ ...FORM, start_date: '2020-03-01', end_date: '2020-04-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.start_date).toMatch(/in the past/);
    expect(res.body.errors.end_date).toMatch(/in the past/);
    expect(projects.update).not.toHaveBeenCalled();
  });

  it('leaves an already-past start and end date alone when neither is being changed', async () => {
    projects.findById.mockResolvedValue({ ...PROJECT, start_date: '2020-01-01', end_date: '2020-02-01' });
    const res = await (await allScope(EDIT)).put('/api/project/projects/1').send({ ...FORM, start_date: '2020-01-01', end_date: '2020-02-01' });
    expect(res.status).toBe(200);
    expect(projects.update).toHaveBeenCalledWith(1, expect.objectContaining({ start_date: '2020-01-01', end_date: '2020-02-01' }), [8]);
  });
});
