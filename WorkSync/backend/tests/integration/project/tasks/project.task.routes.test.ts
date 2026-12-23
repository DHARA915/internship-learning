import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { taskRepository } from '../../../../src/repositories/project/project.task.repository.js';
import { projectRepository } from '../../../../src/repositories/project/project.project.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/project/project.task.repository.js', () => ({
  taskRepository: {
    list: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), updateStatus: vi.fn(), remove: vi.fn(), usage: vi.fn(), incompleteSubtaskCount: vi.fn(),
    listSubtasks: vi.fn(), findSubtaskById: vi.fn(), createSubtask: vi.fn(), updateSubtask: vi.fn(), removeSubtask: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/project/project.project.repository.js', () => ({
  projectRepository: { isMember: vi.fn(), statusOf: vi.fn(), employeesExist: vi.fn(), isManager: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const tasks = vi.mocked(taskRepository);
const projects = vi.mocked(projectRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'project.task.view';
const CREATE = 'project.task.create';
const EDIT = 'project.task.edit';
const DELETE = 'project.task.delete';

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

const TASK = {
  id: 1, project_id: 9, project_title: 'Website Redesign', title: 'Design the homepage', description: 'New layout', status: 'todo' as const,
  priority: 'medium' as const, assignee_id: 3, assignee_name: 'Priya Rao', due_date: '2027-03-01', subtask_count: 2, subtask_done_count: 1, created_at: '2027-02-01T09:00:00Z',
};
const FORM = { project_id: 9, title: 'Design the homepage', description: 'New layout', status: 'todo', priority: 'medium', assignee_id: 3, due_date: '2027-03-01' };
const EDIT_FORM = { title: 'Design the homepage', description: 'New layout', status: 'todo', priority: 'medium', assignee_id: 3, due_date: '2027-03-01' };
const SUBTASK = { id: 1, task_id: 1, title: 'Wireframe', is_done: false, created_at: '2027-02-01T09:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  tasks.list.mockResolvedValue({ rows: [TASK], total: 1 });
  tasks.findById.mockResolvedValue(TASK);
  projects.isMember.mockResolvedValue(true);
  projects.isManager.mockResolvedValue(true);
  projects.statusOf.mockResolvedValue('ongoing');
  tasks.create.mockResolvedValue(1);
  tasks.usage.mockResolvedValue({ subtaskCount: 2, timesheetCount: 3 });
  tasks.incompleteSubtaskCount.mockResolvedValue(0);
  projects.employeesExist.mockResolvedValue(new Set([3]));
  tasks.listSubtasks.mockResolvedValue([SUBTASK]);
  tasks.findSubtaskById.mockResolvedValue(SUBTASK);
  tasks.createSubtask.mockResolvedValue(2);
});

describe('Tasks: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await allScope(VIEW)).get('/api/project/tasks');
    expect(list.status).toBe(200);
    expect(list.body.data[0]).toMatchObject({ title: 'Design the homepage' });
    expect((await (await allScope(VIEW)).get('/api/project/tasks/1')).status).toBe(200);
    expect((await (await allScope('project.project.view')).get('/api/project/tasks')).status).toBe(403);
  });

  it('a viewer cannot create, edit or delete', async () => {
    const agent = await allScope(VIEW);
    expect((await agent.post('/api/project/tasks').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(403);
    expect((await agent.delete('/api/project/tasks/1')).status).toBe(403);
    expect((await agent.post('/api/project/tasks/1/subtasks').send({ title: 'Wireframe' })).status).toBe(403);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await ownScope(CREATE)).post('/api/project/tasks').send(FORM)).status).toBe(201);
    expect((await (await ownScope(EDIT)).put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(200);
    expect((await (await ownScope(DELETE)).delete('/api/project/tasks/1')).status).toBe(200);
  });

  it('"own" scope is passed through to the list and get', async () => {
    await (await ownScope(VIEW)).get('/api/project/tasks');
    expect(tasks.list).toHaveBeenLastCalledWith({ scope: 'own', employeeId: 7 }, expect.any(Object));
    await (await ownScope(VIEW)).get('/api/project/tasks/1');
    expect(tasks.findById).toHaveBeenLastCalledWith(1, { scope: 'own', employeeId: 7 });
  });

  it('"My Tasks" (view=own, the default) and "Team Tasks" (view=team) both reach the list, same scope either way', async () => {
    await (await ownScope(VIEW)).get('/api/project/tasks');
    expect(tasks.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ view: 'own' }));
    await (await ownScope(VIEW)).get('/api/project/tasks?view=team');
    expect(tasks.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ view: 'team' }));
  });

  it('HR asks for one tab at a time; the Super Admin\'s single list is always everything', async () => {
    await (await allScope(VIEW)).get('/api/project/tasks?view=own');
    expect(tasks.list).toHaveBeenLastCalledWith({ scope: 'all', employeeId: 7 }, expect.objectContaining({ view: 'own' }));
    await (await allScope()).get('/api/project/tasks?view=own');
    expect(tasks.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ view: 'team' }));
  });

  it('a search reaches the list — the repository matches it against the title or the assignee\'s name', async () => {
    await (await allScope(VIEW)).get('/api/project/tasks?search=homepage');
    expect(tasks.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ search: 'homepage' }));
  });

  it('an assignee filter reaches the list, for Team Tasks\' "members of this project" filter', async () => {
    await (await allScope(VIEW)).get('/api/project/tasks?assignee_id=3');
    expect(tasks.list).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ assignee_id: 3 }));
  });

  it('with "own" scope, refuses to open a task in a project the actor is not a member of', async () => {
    projects.isMember.mockResolvedValue(false);
    const res = await (await ownScope(CREATE)).post('/api/project/tasks').send(FORM);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/not a member of that project/);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('with "all" scope (as a grant), the actor\'s own membership check does not apply — but being the project\'s manager is still required', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send(FORM);
    expect(res.status).toBe(201);
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope(CREATE)).post('/api/project/tasks').send(FORM)).status).toBe(403);
  });

  it('reports what deleting a task would affect (its subtasks and logged timesheet entries, both cascade-deleted), for the delete-confirmation dialog', async () => {
    const res = await (await allScope(DELETE)).get('/api/project/tasks/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      record_label: 'Design the homepage', blocked: [],
      related: [{ key: 'subtasks', label: 'Subtasks', count: 2 }, { key: 'timesheets', label: 'Timesheet entries', count: 3 }],
    });
  });

  it('refuses the usage check without the delete key, and 404s for a task that no longer exists', async () => {
    expect((await (await allScope(VIEW)).get('/api/project/tasks/1/usage')).status).toBe(403);
    tasks.findById.mockResolvedValue(undefined);
    expect((await (await allScope(DELETE)).get('/api/project/tasks/9/usage')).status).toBe(404);
  });
});

describe('Tasks: rules', () => {
  it('creates a task and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send(FORM);
    expect(res.status).toBe(201);
    expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({ project_id: 9, title: FORM.title, assignee_id: 3 }), 5);
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('refuses a project that no longer exists', async () => {
    projects.statusOf.mockResolvedValue(undefined);
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.project_id).toMatch(/no longer exists/);
  });

  it.each(['completed', 'cancelled'])('refuses a new task in a %s project, for its manager and the Super Admin alike, and says what to do instead', async (status) => {
    projects.statusOf.mockResolvedValue(status);
    for (const agent of [await ownScope(CREATE), await allScope()]) {
      const res = await agent.post('/api/project/tasks').send(FORM);
      expect(res.status).toBe(422);
      expect(res.body.errors.project_id).toBe(`This project is ${status}, so no new task can be added to it. Choose another project, or change its status to Ongoing first.`);
    }
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('a project on hold still takes new tasks, and an existing task of a finished project can still be edited', async () => {
    projects.statusOf.mockResolvedValue('on_hold');
    expect((await (await ownScope(CREATE)).post('/api/project/tasks').send(FORM)).status).toBe(201);
    projects.statusOf.mockResolvedValue('completed');
    expect((await (await ownScope(EDIT)).put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(200);
  });

  it('refuses an assignee who no longer exists or is inactive', async () => {
    projects.employeesExist.mockResolvedValue(new Set());
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.assignee_id).toMatch(/no longer exists or is inactive/);
  });

  it('refuses an assignee who is not a member of that project', async () => {
    projects.isMember.mockImplementation(async (_projectId, employeeId) => employeeId !== 3);
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.assignee_id).toMatch(/not a member of the project/);
  });

  it('refuses to assign a task to its own creator', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send({ ...FORM, assignee_id: 7 });
    expect(res.status).toBe(422);
    expect(res.body.errors.assignee_id).toMatch(/not yourself/);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('creates a task with no assignee', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send({ ...FORM, assignee_id: undefined });
    expect(res.status).toBe(201);
    expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({ assignee_id: null }), 5);
  });

  it('updates a task\'s fields and tells open screens to reload; the project and the status cannot be changed this way', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    // Standard practice: the manager edits the task's fields; moving its status is the assignee's job, so a status sent here is ignored.
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1').send({ ...EDIT_FORM, status: 'in_progress' });
    expect(res.status).toBe(200);
    expect(tasks.update).toHaveBeenCalledWith(1, expect.objectContaining({ title: EDIT_FORM.title }));
    expect(tasks.update.mock.calls[0]![1]).not.toHaveProperty('project_id');
    expect(tasks.update.mock.calls[0]![1]).not.toHaveProperty('status');
    expect(tasks.updateStatus).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('a task that no longer exists answers 404 on get, update and delete', async () => {
    tasks.findById.mockResolvedValue(undefined);
    expect((await (await allScope()).get('/api/project/tasks/9')).status).toBe(404);
    expect((await (await allScope()).put('/api/project/tasks/9').send(EDIT_FORM)).status).toBe(404);
    expect((await (await allScope()).delete('/api/project/tasks/9')).status).toBe(404);
  });
});

describe('Tasks: due date must be today or later', () => {
  it('refuses to create a task with a past due date', async () => {
    const res = await (await allScope(CREATE)).post('/api/project/tasks').send({ ...FORM, due_date: '2020-01-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.due_date).toMatch(/in the past/);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('refuses to change a task\'s due date to a new past date', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, due_date: '2020-01-01' });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1').send({ ...EDIT_FORM, due_date: '2020-06-15' });
    expect(res.status).toBe(422);
    expect(res.body.errors.due_date).toMatch(/in the past/);
    expect(tasks.update).not.toHaveBeenCalled();
  });

  it('leaves an already-overdue task\'s due date alone when it is not being changed, so editing its other fields still works', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, due_date: '2020-01-01' });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1').send({ ...EDIT_FORM, due_date: '2020-01-01' });
    expect(res.status).toBe(200);
    expect(tasks.update).toHaveBeenCalledWith(1, expect.objectContaining({ due_date: '2020-01-01' }));
  });
});

describe('Tasks: only the project\'s own manager fully creates, edits or deletes a task', () => {
  it('a plain project member (isManager false) is refused create, full edit and delete', async () => {
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope(CREATE)).post('/api/project/tasks').send(FORM)).status).toBe(403);
    expect((await (await allScope(EDIT)).put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(403);
    expect((await (await allScope(DELETE)).delete('/api/project/tasks/1')).status).toBe(403);
    expect((await (await allScope(DELETE)).get('/api/project/tasks/1/usage')).status).toBe(403);
    expect(tasks.create).not.toHaveBeenCalled();
    expect(tasks.update).not.toHaveBeenCalled();
    expect(tasks.remove).not.toHaveBeenCalled();
  });

  it('a plain employee cannot edit the task assigned to them, nor a manager delete a task in a project they do not manage', async () => {
    projects.isManager.mockResolvedValue(false);
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    const employee = await ownScope(VIEW, EDIT);
    expect((await employee.get('/api/project/tasks/1')).body.can).toEqual({ edit: false, delete: false });
    expect((await employee.put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(403);
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 3 });
    const manager = await ownScope(VIEW, CREATE, EDIT, DELETE);
    expect((await manager.delete('/api/project/tasks/1')).status).toBe(403);
    expect(tasks.update).not.toHaveBeenCalled();
    expect(tasks.remove).not.toHaveBeenCalled();
  });

  it('that task\'s own assignee may still move its status, even without being the project\'s manager', async () => {
    projects.isManager.mockResolvedValue(false);
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'in_progress' });
    expect(res.status).toBe(200);
    expect(tasks.updateStatus).toHaveBeenCalledWith(1, 'in_progress');
  });

  it('refuses to move a task\'s status for someone who is neither its assignee nor its manager', async () => {
    projects.isManager.mockResolvedValue(false);
    // TASK.assignee_id is 3, the signed-in actor is employee 7.
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'in_progress' });
    expect(res.status).toBe(403);
    expect(tasks.updateStatus).not.toHaveBeenCalled();
  });

  it('a manager never edits, deletes or restructures a task assigned to themselves, but still moves it and ticks its steps', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 }); // the signed-in actor, who also manages the project
    const agent = await ownScope(VIEW, EDIT, DELETE);
    expect((await agent.get('/api/project/tasks/1')).body.can).toEqual({ edit: false, delete: false });
    const edited = await agent.put('/api/project/tasks/1').send(EDIT_FORM);
    expect(edited.status).toBe(403);
    expect(edited.body.message).toMatch(/assigned to you/);
    expect((await agent.delete('/api/project/tasks/1')).status).toBe(403);
    expect((await agent.get('/api/project/tasks/1/usage')).status).toBe(403);
    expect((await agent.post('/api/project/tasks/1/subtasks').send({ title: 'New step' })).status).toBe(403);
    expect((await agent.delete('/api/project/tasks/subtasks/1')).status).toBe(403);
    for (const write of [tasks.update, tasks.remove, tasks.createSubtask, tasks.removeSubtask]) expect(write).not.toHaveBeenCalled();
    expect((await agent.put('/api/project/tasks/1/status').send({ status: 'in_progress' })).status).toBe(200);
    expect((await agent.put('/api/project/tasks/subtasks/1').send({ is_done: true })).status).toBe(200);
  });

  it('the same manager still edits and deletes the tasks of others in that project', async () => {
    const agent = await ownScope(VIEW, EDIT, DELETE);
    expect((await agent.get('/api/project/tasks/1')).body.can).toEqual({ edit: true, delete: true });
    expect((await agent.put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(200);
    expect((await agent.delete('/api/project/tasks/1')).status).toBe(200);
  });

  it('the Super Admin bypasses the manager check', async () => {
    projects.isManager.mockResolvedValue(false);
    expect((await (await allScope()).put('/api/project/tasks/1').send(EDIT_FORM)).status).toBe(200);
  });
});

describe('Tasks: the Board moves a task between its fixed columns', () => {
  it('moves a task to another status and tells open screens to reload, touching nothing else the task holds', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'in_progress' });
    expect(res.status).toBe(200);
    expect(tasks.updateStatus).toHaveBeenCalledWith(1, 'in_progress');
    expect(tasks.update).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledWith('project');
  });

  it('needs the edit key', async () => {
    expect((await (await allScope(VIEW)).put('/api/project/tasks/1/status').send({ status: 'done' })).status).toBe(403);
    expect(tasks.updateStatus).not.toHaveBeenCalled();
  });

  it('an unassigned task falls to its own manager, since nobody else could ever move it', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: null });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'in_progress' });
    expect(res.status).toBe(200);
    expect(tasks.updateStatus).toHaveBeenCalledWith(1, 'in_progress');
  });

  it('refuses a status outside the fixed columns', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'blocked' });
    expect(res.status).toBe(422);
    expect(tasks.updateStatus).not.toHaveBeenCalled();
  });

  it('a task that no longer exists answers 404', async () => {
    tasks.findById.mockResolvedValue(undefined);
    expect((await (await allScope(EDIT)).put('/api/project/tasks/9/status').send({ status: 'done' })).status).toBe(404);
  });
});

describe('Tasks: moving to Done needs every subtask checked', () => {
  it('refuses to move to Done while a subtask is still unchecked', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    tasks.incompleteSubtaskCount.mockResolvedValue(1);
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'done' });
    expect(res.status).toBe(422);
    expect(res.body.errors.status).toMatch(/subtask/i);
    expect(tasks.updateStatus).not.toHaveBeenCalled();
  });

  it('moves to Done once every subtask is checked (or there are none)', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    tasks.incompleteSubtaskCount.mockResolvedValue(0);
    const res = await (await allScope(EDIT)).put('/api/project/tasks/1/status').send({ status: 'done' });
    expect(res.status).toBe(200);
    expect(tasks.updateStatus).toHaveBeenCalledWith(1, 'done');
  });
});

describe('Subtasks', () => {
  it('lists, adds and removes subtasks behind the task keys (the project\'s manager), returning the fresh list each time', async () => {
    expect((await (await allScope(VIEW)).get('/api/project/tasks/1/subtasks')).status).toBe(200);

    const added = await (await allScope(EDIT)).post('/api/project/tasks/1/subtasks').send({ title: 'Wireframe' });
    expect(added.status).toBe(201);
    expect(tasks.createSubtask).toHaveBeenCalledWith(1, 'Wireframe');
    expect(added.body).toEqual([SUBTASK]);

    const removed = await (await allScope(EDIT)).delete('/api/project/tasks/subtasks/1');
    expect(removed.status).toBe(200);
    expect(tasks.removeSubtask).toHaveBeenCalledWith(1);
  });

  it('only the task\'s own assignee toggles a subtask done or not — its manager cannot', async () => {
    // TASK.assignee_id is 3, the signed-in actor is employee 7 (the project's manager, isManager stays true by default).
    const refused = await (await allScope(EDIT)).put('/api/project/tasks/subtasks/1').send({ is_done: true });
    expect(refused.status).toBe(403);
    expect(tasks.updateSubtask).not.toHaveBeenCalled();

    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    const toggled = await (await allScope(EDIT)).put('/api/project/tasks/subtasks/1').send({ is_done: true });
    expect(toggled.status).toBe(200);
    expect(tasks.updateSubtask).toHaveBeenCalledWith(1, { is_done: true });
  });

  it('an unassigned task\'s subtasks fall to its own manager, since nobody else could ever toggle them', async () => {
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: null });
    const res = await (await allScope(EDIT)).put('/api/project/tasks/subtasks/1').send({ is_done: true });
    expect(res.status).toBe(200);
    expect(tasks.updateSubtask).toHaveBeenCalledWith(1, { is_done: true });
  });

  it('needs the task\'s edit key to add, toggle or remove a subtask', async () => {
    const agent = await allScope(VIEW);
    expect((await agent.post('/api/project/tasks/1/subtasks').send({ title: 'Wireframe' })).status).toBe(403);
    expect((await agent.put('/api/project/tasks/subtasks/1').send({ is_done: true })).status).toBe(403);
    expect((await agent.delete('/api/project/tasks/subtasks/1')).status).toBe(403);
  });

  it('refuses to add a subtask to a task that no longer exists', async () => {
    tasks.findById.mockResolvedValue(undefined);
    const res = await (await allScope(EDIT)).post('/api/project/tasks/9/subtasks').send({ title: 'Wireframe' });
    expect(res.status).toBe(404);
    expect(tasks.createSubtask).not.toHaveBeenCalled();
  });

  it('the task\'s own assignee (not its manager) may toggle a subtask, but not add or remove one', async () => {
    projects.isManager.mockResolvedValue(false);
    tasks.findById.mockResolvedValue({ ...TASK, assignee_id: 7 });
    const agent = await allScope(EDIT);
    const toggled = await agent.put('/api/project/tasks/subtasks/1').send({ is_done: true });
    expect(toggled.status).toBe(200);
    expect(tasks.updateSubtask).toHaveBeenCalledWith(1, { is_done: true });

    expect((await agent.post('/api/project/tasks/1/subtasks').send({ title: 'Wireframe' })).status).toBe(403);
    expect(tasks.createSubtask).not.toHaveBeenCalled();
    expect((await agent.delete('/api/project/tasks/subtasks/1')).status).toBe(403);
    expect(tasks.removeSubtask).not.toHaveBeenCalled();
  });

  it('a subtask that no longer exists answers 404', async () => {
    tasks.findSubtaskById.mockResolvedValue(undefined);
    expect((await (await allScope(EDIT)).put('/api/project/tasks/subtasks/9').send({ is_done: true })).status).toBe(404);
    expect((await (await allScope(EDIT)).delete('/api/project/tasks/subtasks/9')).status).toBe(404);
  });
});
