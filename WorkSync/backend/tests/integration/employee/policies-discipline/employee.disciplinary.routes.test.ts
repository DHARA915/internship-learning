import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { disciplinaryRepository } from '../../../../src/repositories/employee/employee.disciplinary.repository.js';
import { employeesInScope } from '../../../../src/repositories/access/access.scope.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.disciplinary.repository.js', () => ({
  loginBlockedSql: () => 'false',
  disciplinaryRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({})),
    list: vi.fn(async () => []), findById: vi.fn(), employeeIds: vi.fn(async () => [11, 12]), actionType: vi.fn(),
    missingEmployees: vi.fn(async () => []), create: vi.fn(async () => 5), update: vi.fn(), removeEmployee: vi.fn(async () => 1),
    remove: vi.fn(async () => []), attachmentAction: vi.fn(), actionTypes: vi.fn(async () => []), options: vi.fn(async () => ({ action_types: [], employees: [] })),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(disciplinaryRepository);
const inScope = vi.mocked(employeesInScope);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.disciplinary_action.${action}`, scope }));
const EMPLOYEE = grants('own', 'view');
const MANAGER = grants('direct_reports', 'view', 'create');
const HR_EXECUTIVE = grants('all', 'view', 'create', 'edit');

/** Signs in as a user linked to employee 9; no grants = Super Admin. */
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  if (grant) access.expand.mockResolvedValue({ roles: [ROLE], grants: grant, fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

const ACTION = { id: 5, action_type_id: 1, action_name: 'Verbal Warning', employees: [{ id: 11, name: 'Jacob', badge_id: 'E11', photo_url: null }], attachment_url: null };
const WARNING = { id: 1, action_type: 'warning', block_login: false };
const SUSPENSION = { id: 3, action_type: 'suspension', block_login: true };
const FORM = { employee_ids: [11, 12], action_type_id: 1, description: 'Late arrival', start_date: '2026-12-05' };
const send = (agent: ReturnType<typeof request.agent>, method: 'post' | 'put', url: string, data: unknown) =>
  agent[method](url).field('data', JSON.stringify(data));

describe('/api/disciplinary-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.findById.mockResolvedValue(ACTION as never);
    repo.actionType.mockResolvedValue(WARNING);
    inScope.mockResolvedValue(true);
  });

  it('requires a session and the view permission; lists with the view scope', async () => {
    expect((await request(createApp()).get('/api/disciplinary-actions')).status).toBe(401);
    expect((await (await signedIn(grants('all', 'create'))).get('/api/disciplinary-actions')).status).toBe(403);
    const res = await (await signedIn(EMPLOYEE)).get('/api/disciplinary-actions?search=late&sort=start_date&order=asc');
    expect(res.status).toBe(200);
    expect(repo.list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'late', sort: 'start_date', order: 'asc' }), { scope: 'own', employeeId: 9 });
  });

  it('answers 404 for an action with none of its employees in scope', async () => {
    repo.findById.mockResolvedValueOnce({ ...ACTION, employees: [] } as never);
    expect((await (await signedIn(EMPLOYEE)).get('/api/disciplinary-actions/5')).status).toBe(404);
  });

  it('refuses changes to employees (view only)', async () => {
    const agent = await signedIn(EMPLOYEE);
    expect((await send(agent, 'post', '/api/disciplinary-actions', FORM)).status).toBe(403);
    expect((await send(agent, 'put', '/api/disciplinary-actions/5', FORM)).status).toBe(403);
    expect((await agent.delete('/api/disciplinary-actions/5')).status).toBe(403);
    expect((await agent.get('/api/disciplinary-actions/options')).status).toBe(403);
  });

  it('validates the form and the suspension length', async () => {
    const agent = await signedIn();
    const bad = await send(agent, 'post', '/api/disciplinary-actions', { employee_ids: [], action_type_id: '', description: ' ', start_date: '' });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.body.errors)).toEqual(expect.arrayContaining(['employee_ids', 'action_type_id', 'description', 'start_date']));
    repo.actionType.mockResolvedValue(SUSPENSION);
    const noDays = await send(agent, 'post', '/api/disciplinary-actions', { ...FORM, action_type_id: 3, unit_in: 'days' });
    expect(noDays.body.errors).toEqual({ days: 'Days is required' });
    const noHours = await send(agent, 'post', '/api/disciplinary-actions', { ...FORM, action_type_id: 3, unit_in: 'hours' });
    expect(noHours.body.errors).toEqual({ hours: 'Hours is required' });
  });

  it('creates; keeps the length only for a suspension', async () => {
    const agent = await signedIn();
    expect((await send(agent, 'post', '/api/disciplinary-actions', { ...FORM, unit_in: 'days', days: 2 })).status).toBe(201);
    expect(repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ action_type_id: 1, unit_in: null, days: null, hours: null, created_by: 5 }), [11, 12], {});
    repo.actionType.mockResolvedValue(SUSPENSION);
    await send(agent, 'post', '/api/disciplinary-actions', { ...FORM, action_type_id: 3, unit_in: 'hours', hours: '04:30', days: 2 });
    expect(repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ unit_in: 'hours', days: null, hours: '04:30' }), [11, 12], {});
  });

  it('stops actions against yourself and outside the create scope', async () => {
    const agent = await signedIn(MANAGER);
    const self = await send(agent, 'post', '/api/disciplinary-actions', { ...FORM, employee_ids: [9, 11] });
    expect(self.status).toBe(422);
    expect(self.body.errors.employee_ids).toMatch(/yourself/);
    inScope.mockResolvedValueOnce(false);
    expect((await send(agent, 'post', '/api/disciplinary-actions', FORM)).status).toBe(403);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('needs login_block for a type that blocks login', async () => {
    repo.actionType.mockResolvedValue(SUSPENSION);
    const res = await send(await signedIn(MANAGER), 'post', '/api/disciplinary-actions', { ...FORM, action_type_id: 3, unit_in: 'days', days: 1 });
    expect(res.status).toBe(422);
    expect(res.body.errors.action_type_id).toMatch(/blocks login/);
  });

  it('edits only when the current and new employees are in the edit scope', async () => {
    const agent = await signedIn(HR_EXECUTIVE);
    expect((await send(agent, 'put', '/api/disciplinary-actions/5', FORM)).status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(5, expect.objectContaining({ description: 'Late arrival', updated_by: 5 }), [11, 12], {});
    inScope.mockResolvedValueOnce(false);
    expect((await send(agent, 'put', '/api/disciplinary-actions/5', FORM)).status).toBe(403);
  });

  it('removes one employee, but never the last one', async () => {
    const agent = await signedIn();
    expect((await agent.delete('/api/disciplinary-actions/5/employees/12')).status).toBe(200);
    expect(repo.removeEmployee).toHaveBeenCalledWith(5, 12);
    repo.employeeIds.mockResolvedValueOnce([11]);
    expect((await agent.delete('/api/disciplinary-actions/5/employees/11')).status).toBe(422);
  });

  it('deletes one or many (delete permission only)', async () => {
    expect((await (await signedIn(HR_EXECUTIVE)).delete('/api/disciplinary-actions/5')).status).toBe(403);
    const agent = await signedIn(grants('all', 'view', 'delete'));
    expect((await agent.delete('/api/disciplinary-actions/5')).body).toEqual({ deleted: 1 });
    expect((await agent.post('/api/disciplinary-actions/bulk-delete').send({ ids: [5, 6] })).body).toEqual({ deleted: 2 });
    expect(repo.remove).toHaveBeenLastCalledWith([5, 6]);
  });

  it('reports the employees a disciplinary action would take with it, and a combined label for several at once', async () => {
    expect((await (await signedIn(HR_EXECUTIVE)).get('/api/disciplinary-actions/5/usage')).status).toBe(403);
    const agent = await signedIn(grants('all', 'view', 'delete'));
    const one = await agent.get('/api/disciplinary-actions/5/usage');
    expect(one.body).toEqual({ record_label: 'Verbal Warning', blocked: [], related: [{ key: 'employees', label: 'Employees', count: 1, items: [{ label: 'Jacob', sublabel: 'E11' }] }] });
    repo.findById.mockResolvedValueOnce(ACTION as never).mockResolvedValueOnce({ ...ACTION, id: 6, action_name: 'Late Arrival', employees: [{ id: 12, name: 'Mia', badge_id: null, photo_url: null }] } as never);
    const many = await agent.post('/api/disciplinary-actions/usage').send({ ids: [5, 6] });
    expect(many.body.record_label).toBe('2 disciplinary actions');
    expect(many.body.related[0]).toEqual({ key: 'employees', label: 'Employees', count: 2, items: [{ label: 'Jacob', sublabel: 'E11' }, { label: 'Mia', sublabel: undefined }] });
    repo.findById.mockResolvedValueOnce({ ...ACTION, employees: [] } as never);
    expect((await agent.get('/api/disciplinary-actions/5/usage')).status).toBe(404);
  });

  it('options hide login-blocking types without that permission', async () => {
    repo.options.mockResolvedValue({ action_types: [{ name: 'Verbal', ...WARNING }, { name: 'Suspension', ...SUSPENSION }], employees: [] } as never);
    const res = await (await signedIn(MANAGER)).get('/api/disciplinary-actions/options');
    expect(res.body.action_types.map((action_type: { id: number }) => action_type.id)).toEqual([1]);
  });

  it('blocks sign-in while a disciplinary action blocks login', async () => {
    users.findByLogin.mockResolvedValue(adminUser({ id: 5, username: 'hannah', employee_id: 9, login_blocked: true } as never));
    const res = await request(createApp()).post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/disciplinary/);
  });
});
