import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { milestoneRepository } from '../../../../src/repositories/project/project.milestone.repository.js';
import { projectRepository } from '../../../../src/repositories/project/project.project.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/project/project.milestone.repository.js', () => ({
  milestoneRepository: { list: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('../../../../src/repositories/project/project.project.repository.js', () => ({
  projectRepository: { isMember: vi.fn(), exists: vi.fn(), isManager: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const milestones = vi.mocked(milestoneRepository);
const projects = vi.mocked(projectRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'project.milestone.view';
const CREATE = 'project.milestone.create';
const EDIT = 'project.milestone.edit';
const DELETE = 'project.milestone.delete';

async function signedIn(scope: 'all' | 'own', ...keys: string[]) {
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

const MILESTONE = { id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design approved', description: null, due_date: '2027-03-01', status: 'pending' as const, created_by: 5, created_at: '2027-02-01T09:00:00Z' };
const FORM = { project_id: 9, title: 'Design approved', description: null, due_date: '2027-03-01', status: 'pending' };
const EDIT_FORM = { title: 'Design approved', description: null, due_date: '2027-03-01', status: 'pending' };

beforeEach(() => {
  vi.clearAllMocks();
  milestones.list.mockResolvedValue({ rows: [MILESTONE], total: 1 });
  milestones.findById.mockResolvedValue(MILESTONE);
  milestones.create.mockResolvedValue(1);
  projects.isMember.mockResolvedValue(true);
  projects.exists.mockResolvedValue(true);
  projects.isManager.mockResolvedValue(true);
});

describe('Milestones: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await allScope(VIEW)).get('/api/project/milestones');
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ title: 'Design approved' });
    expect((await (await allScope(VIEW)).get('/api/project/milestones/1')).status).toBe(200);
    expect((await (await allScope('project.project.view')).get('/api/project/milestones')).status).toBe(403);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await allScope(VIEW);
    expect((await agent.post('/api/project/milestones').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/project/milestones/1').send(EDIT_FORM)).status).toBe(403);
    expect((await agent.delete('/api/project/milestones/1')).status).toBe(403);
    expect(milestones.create).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await ownScope(CREATE)).post('/api/project/milestones').send(FORM)).status).toBe(201);
    expect((await (await ownScope(EDIT)).put('/api/project/milestones/1').send(EDIT_FORM)).status).toBe(200);
    expect((await (await ownScope(DELETE)).delete('/api/project/milestones/1')).status).toBe(200);
  });

  it('"own" scope is passed through to the list and get', async () => {
    await (await ownScope(VIEW)).get('/api/project/milestones');
    expect(milestones.list).toHaveBeenLastCalledWith({ scope: 'own', employeeId: 7 }, expect.any(Object));
    await (await ownScope(VIEW)).get('/api/project/milestones/1');
    expect(milestones.findById).toHaveBeenLastCalledWith(1, { scope: 'own', employeeId: 7 });
  });

  it('"My Milestones" (view=own, the default) and "Team Milestones" (view=team) both reach the list', async () => {
    await (await ownScope(VIEW)).get('/api/project/milestones');
    expect(milestones.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ view: 'own' }));
    await (await ownScope(VIEW)).get('/api/project/milestones?view=team');
    expect(milestones.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ view: 'team' }));
  });

  it('with "own" scope, refuses to open a milestone in a project the actor is not a member of', async () => {
    projects.isMember.mockResolvedValue(false);
    const res = await (await ownScope(CREATE)).post('/api/project/milestones').send(FORM);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/not a member of that project/);
    expect(milestones.create).not.toHaveBeenCalled();
  });

  it('with "all" scope (HR), creates a milestone in any project without the membership check — but being the project\'s manager is still required', async () => {
    projects.isMember.mockResolvedValue(false);
    expect((await (await allScope(CREATE)).post('/api/project/milestones').send(FORM)).status).toBe(201);
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope(CREATE)).post('/api/project/milestones').send(FORM)).status).toBe(403);
  });

  it('reports what deleting a milestone would affect (nothing else references it), for the delete-confirmation dialog', async () => {
    const res = await (await allScope(DELETE)).get('/api/project/milestones/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ record_label: 'Design approved', blocked: [], related: [] });
  });

  it('refuses the usage check without the delete key, and 404s for a milestone that no longer exists', async () => {
    expect((await (await allScope(VIEW)).get('/api/project/milestones/1/usage')).status).toBe(403);
    milestones.findById.mockResolvedValue(undefined);
    expect((await (await allScope(DELETE)).get('/api/project/milestones/9/usage')).status).toBe(404);
  });
});

describe('Milestones: only the project\'s own manager creates, edits or deletes one', () => {
  it('a plain project member (isManager false) is refused create, edit and delete — holding the key is not enough', async () => {
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope(CREATE)).post('/api/project/milestones').send(FORM)).status).toBe(403);
    expect((await (await allScope(EDIT)).put('/api/project/milestones/1').send(EDIT_FORM)).status).toBe(403);
    expect((await (await allScope(DELETE)).delete('/api/project/milestones/1')).status).toBe(403);
    expect((await (await allScope(DELETE)).get('/api/project/milestones/1/usage')).status).toBe(403);
    expect(milestones.create).not.toHaveBeenCalled();
    expect(milestones.update).not.toHaveBeenCalled();
    expect(milestones.remove).not.toHaveBeenCalled();
  });

  it('the Super Admin bypasses the manager check', async () => {
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope()).put('/api/project/milestones/1').send(EDIT_FORM)).status).toBe(200);
  });
});

describe('Milestones: rules', () => {
  it('creates a milestone and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(CREATE)).post('/api/project/milestones').send(FORM);
    expect(res.status).toBe(201);
    expect(milestones.create).toHaveBeenCalledWith(expect.objectContaining({ project_id: 9, title: FORM.title }), 5);
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('refuses a project that no longer exists', async () => {
    projects.exists.mockResolvedValue(false);
    const res = await (await allScope(CREATE)).post('/api/project/milestones').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.project_id).toMatch(/no longer exists/);
  });

  it('updates a milestone and tells open screens to reload; the project cannot be changed', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(EDIT)).put('/api/project/milestones/1').send({ ...EDIT_FORM, status: 'achieved' });
    expect(res.status).toBe(200);
    expect(milestones.update).toHaveBeenCalledWith(1, expect.objectContaining({ status: 'achieved' }));
    expect(milestones.update.mock.calls[0]![1]).not.toHaveProperty('project_id');
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('a milestone that no longer exists answers 404 on get, update and delete', async () => {
    milestones.findById.mockResolvedValue(undefined);
    expect((await (await allScope()).get('/api/project/milestones/9')).status).toBe(404);
    expect((await (await allScope()).put('/api/project/milestones/9').send(EDIT_FORM)).status).toBe(404);
    expect((await (await allScope()).delete('/api/project/milestones/9')).status).toBe(404);
  });
});

describe('Milestones: due date must be today or later', () => {
  it('refuses to create a milestone with a past due date', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/milestones').send({ ...FORM, due_date: '2020-01-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.due_date).toMatch(/in the past/);
    expect(milestones.create).not.toHaveBeenCalled();
  });

  it('refuses to change a milestone\'s due date to a new past date', async () => {
    milestones.findById.mockResolvedValue({ ...MILESTONE, due_date: '2020-01-01' });
    const res = await (await allScope(EDIT)).put('/api/project/milestones/1').send({ ...EDIT_FORM, due_date: '2020-06-15' });
    expect(res.status).toBe(422);
    expect(res.body.errors.due_date).toMatch(/in the past/);
    expect(milestones.update).not.toHaveBeenCalled();
  });

  it('leaves an already-overdue milestone\'s due date alone when it is not being changed', async () => {
    milestones.findById.mockResolvedValue({ ...MILESTONE, due_date: '2020-01-01' });
    const res = await (await allScope(EDIT)).put('/api/project/milestones/1').send({ ...EDIT_FORM, due_date: '2020-01-01' });
    expect(res.status).toBe(200);
    expect(milestones.update).toHaveBeenCalledWith(1, expect.objectContaining({ due_date: '2020-01-01' }));
  });
});
