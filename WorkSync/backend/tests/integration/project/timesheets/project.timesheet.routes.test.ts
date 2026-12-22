import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { timesheetRepository } from '../../../../src/repositories/project/project.timesheet.repository.js';
import { taskRepository } from '../../../../src/repositories/project/project.task.repository.js';
import { projectRepository } from '../../../../src/repositories/project/project.project.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/project/project.timesheet.repository.js', () => ({
  timesheetRepository: { list: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('../../../../src/repositories/project/project.task.repository.js', () => ({ taskRepository: { findById: vi.fn() } }));
vi.mock('../../../../src/repositories/project/project.project.repository.js', () => ({
  projectRepository: { isMember: vi.fn(), exists: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const timesheets = vi.mocked(timesheetRepository);
const tasks = vi.mocked(taskRepository);
const projects = vi.mocked(projectRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'project.timesheet.view';
const CREATE = 'project.timesheet.create';
const EDIT = 'project.timesheet.edit';
const DELETE = 'project.timesheet.delete';

async function signedIn(scope: 'all' | 'own', employeeId: number | null, ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: employeeId });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}
const allScope = (...keys: string[]) => signedIn('all', 7, ...keys);
const ownScope = (...keys: string[]) => signedIn('own', 7, ...keys);
const noEmployee = (...keys: string[]) => signedIn('all', null, ...keys);

const TASK = { id: 3, project_id: 9, project_title: 'Website Redesign', title: 'Design the homepage' };
const TIMESHEET = { id: 1, task_id: 3, task_title: 'Design the homepage', project_id: 9, project_title: 'Website Redesign', employee_id: 7, employee_name: 'Olivia Bennett', date: '2027-02-10', hours: 2.5, note: 'Wireframes', created_at: '2027-02-10T09:00:00Z' };
const FORM = { task_id: 3, date: '2027-02-10', hours: 2.5, note: 'Wireframes' };
const EDIT_FORM = { date: '2027-02-10', hours: 2.5, note: 'Wireframes' };

beforeEach(() => {
  vi.clearAllMocks();
  timesheets.list.mockResolvedValue({ rows: [TIMESHEET], total: 1 });
  timesheets.findById.mockResolvedValue(TIMESHEET);
  timesheets.create.mockResolvedValue(1);
  tasks.findById.mockResolvedValue(TASK as never);
  projects.isMember.mockResolvedValue(true);
});

describe('Timesheets: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await allScope(VIEW)).get('/api/project/timesheets');
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ task_title: 'Design the homepage' });
    expect((await (await allScope(VIEW)).get('/api/project/timesheets/1')).status).toBe(200);
    expect((await (await allScope('project.project.view')).get('/api/project/timesheets')).status).toBe(403);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await allScope(VIEW);
    expect((await agent.post('/api/project/timesheets').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/project/timesheets/1').send(EDIT_FORM)).status).toBe(403);
    expect((await agent.delete('/api/project/timesheets/1')).status).toBe(403);
    expect(timesheets.create).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await ownScope(CREATE)).post('/api/project/timesheets').send(FORM)).status).toBe(201);
    expect((await (await ownScope(EDIT)).put('/api/project/timesheets/1').send(EDIT_FORM)).status).toBe(200);
    expect((await (await ownScope(DELETE)).delete('/api/project/timesheets/1')).status).toBe(200);
  });

  it('"own" scope is passed through to the list and get', async () => {
    await (await ownScope(VIEW)).get('/api/project/timesheets');
    expect(timesheets.list).toHaveBeenLastCalledWith({ scope: 'own', employeeId: 7 }, expect.any(Object));
    await (await ownScope(VIEW)).get('/api/project/timesheets/1');
    expect(timesheets.findById).toHaveBeenLastCalledWith(1, { scope: 'own', employeeId: 7 });
  });

  it('HR asks for one tab at a time: "own" and "team" both reach the list as asked; the Super Admin\'s single list is always everything', async () => {
    const agent = await allScope(VIEW);
    await agent.get('/api/project/timesheets?view=own');
    expect(timesheets.list).toHaveBeenLastCalledWith({ scope: 'all', employeeId: 7 }, expect.objectContaining({ view: 'own' }));
    await agent.get('/api/project/timesheets?view=team');
    expect(timesheets.list).toHaveBeenLastCalledWith({ scope: 'all', employeeId: 7 }, expect.objectContaining({ view: 'team' }));
    await (await noEmployee()).get('/api/project/timesheets?view=own');
    expect(timesheets.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ view: 'team' }));
  });

  it('a search reaches the list — the repository matches it against the task\'s title or the employee\'s name', async () => {
    await (await allScope(VIEW)).get('/api/project/timesheets?search=priya');
    expect(timesheets.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ search: 'priya' }));
  });

  it('a date range reaches the list, for filtering timesheet entries date-wise', async () => {
    await (await allScope(VIEW)).get('/api/project/timesheets?date_from=2027-02-01&date_to=2027-02-28');
    expect(timesheets.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ date_from: '2027-02-01', date_to: '2027-02-28' }));
  });

  it('the Super Admin (no employee record) cannot log time: there is nothing to log it against', async () => {
    const res = await (await noEmployee(CREATE)).post('/api/project/timesheets').send(FORM);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/no employee record/);
    expect(timesheets.create).not.toHaveBeenCalled();
  });

  it('with "own" scope, refuses to log time against a task in a project the actor is not a member of', async () => {
    projects.isMember.mockResolvedValue(false);
    const res = await (await ownScope(CREATE)).post('/api/project/timesheets').send(FORM);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/not a member of that project/);
    expect(timesheets.create).not.toHaveBeenCalled();
  });

  it('reports what deleting a timesheet entry would affect (nothing else references it), for the delete-confirmation dialog', async () => {
    const res = await (await allScope(DELETE)).get('/api/project/timesheets/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ record_label: 'Design the homepage — 2027-02-10', blocked: [], related: [] });
  });

  it('refuses the usage check without the delete key, and 404s for an entry that no longer exists', async () => {
    expect((await (await allScope(VIEW)).get('/api/project/timesheets/1/usage')).status).toBe(403);
    timesheets.findById.mockResolvedValue(undefined);
    expect((await (await allScope(DELETE)).get('/api/project/timesheets/9/usage')).status).toBe(404);
  });
});

describe('Timesheets: rules', () => {
  it('logs time against the signed-in employee and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(CREATE)).post('/api/project/timesheets').send(FORM);
    expect(res.status).toBe(201);
    expect(timesheets.create).toHaveBeenCalledWith(expect.objectContaining({ task_id: 3, hours: 2.5 }), 7, 5);
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('refuses a task that no longer exists', async () => {
    tasks.findById.mockResolvedValue(undefined);
    const res = await (await allScope(CREATE)).post('/api/project/timesheets').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.task_id).toMatch(/no longer exists/);
  });

  it('refuses hours outside 0-24', async () => {
    const tooMany = await (await allScope(CREATE)).post('/api/project/timesheets').send({ ...FORM, hours: 30 });
    expect(tooMany.status).toBe(422);
    const zero = await (await allScope(CREATE)).post('/api/project/timesheets').send({ ...FORM, hours: 0 });
    expect(zero.status).toBe(422);
    expect(timesheets.create).not.toHaveBeenCalled();
  });

  it('updates an entry and tells open screens to reload; the task cannot be changed', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(EDIT)).put('/api/project/timesheets/1').send({ ...EDIT_FORM, hours: 4 });
    expect(res.status).toBe(200);
    expect(timesheets.update).toHaveBeenCalledWith(1, expect.objectContaining({ hours: 4 }));
    expect(timesheets.update.mock.calls[0]![1]).not.toHaveProperty('task_id');
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('an entry that no longer exists answers 404 on get, update and delete', async () => {
    timesheets.findById.mockResolvedValue(undefined);
    expect((await (await allScope()).get('/api/project/timesheets/9')).status).toBe(404);
    expect((await (await allScope()).put('/api/project/timesheets/9').send(EDIT_FORM)).status).toBe(404);
    expect((await (await allScope()).delete('/api/project/timesheets/9')).status).toBe(404);
  });
});
