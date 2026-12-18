import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { rotationAssignRepository } from '../../../../src/repositories/employee/employee.rotationAssign.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.rotationAssign.repository.js', async (orig) => ({
  ...(await orig<object>()),
  rotationAssignRepository: {
    connection: { fn: { now: () => 'now' } },
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({ fn: { now: () => 'now' } })),
    list: vi.fn(async () => []), findById: vi.fn(), started: vi.fn(async () => []), raw: vi.fn(), forApply: vi.fn(), activeFor: vi.fn(async () => undefined),
    openRequest: vi.fn(async () => undefined), pendingRequestIds: vi.fn(async () => []), closeRequests: vi.fn(), employee: vi.fn(), rotation: vi.fn(), create: vi.fn(async () => 7), update: vi.fn(), remove: vi.fn(async () => 1),
    setWork: vi.fn(async () => true), options: vi.fn(async () => ({ employees: [], rotations: [] })), inScope: vi.fn(async (ids: number[]) => new Set(ids)),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(rotationAssignRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.rotating_shift.${action}`, scope }));
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

const STEPS = [{ id: 1, name: 'Morning Shift' }, { id: 2, name: 'Night Shift' }];
const person = (id: number) => ({ id, name: `E${id}`, badge_id: `B${id}`, photo_url: null, is_active: true, department: null, job_position: null });
const ROW = {
  id: 5, employee: person(11), rotation: { id: 3, name: 'Morning / Night Rotation', steps: STEPS }, start_date: '2020-01-01', based_on: 'after',
  rotate_after_days: 7, rotate_every: null, is_active: true, archived_on: null, created_at: '2020-01-01',
};
const FORM = { employee_ids: [11], rotation_id: 3, start_date: '2099-01-01', based_on: 'after', rotate_after_days: 7 };
const URL = '/api/rotating-shift-assigns';

describe('/api/rotating-shift-assigns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.findById.mockResolvedValue(ROW as never);
    repo.list.mockResolvedValue([ROW] as never);
    repo.activeFor.mockResolvedValue(undefined);
    repo.openRequest.mockResolvedValue(undefined);
    repo.employee.mockResolvedValue({ id: 11, name: 'Priya', is_active: true });
    repo.rotation.mockResolvedValue({ id: 3, name: 'Morning / Night Rotation', steps: 2 });
    repo.inScope.mockImplementation(async (ids: number[]) => new Set(ids));
    repo.forApply.mockResolvedValue({ start_date: '2020-01-01', based_on: 'after', rotate_after_days: 7, rotate_every: null, is_active: true, employee_id: 11, employee_active: true, steps: [1, 2] });
  });

  it('lists with the rotation worked out: rotate text, current shift, next switch and next shift', async () => {
    const res = await (await signedIn()).get(URL);
    expect(res.status).toBe(200);
    const row = res.body.data[0];
    expect(row.rotate).toBe('Rotate after 7 days');
    expect([row.current_item.name, row.next_item.name]).toHaveLength(2);
    expect(row.current_item.name).not.toBe(row.next_item.name);
    expect(row.next_switch).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(row.can).toEqual({ edit: true, archive: true, delete: true });
  });

  it('filters on the worked-out current shift', async () => {
    const agent = await signedIn();
    const row = (await agent.get(URL)).body.data[0];
    const other = row.current_item.id === 1 ? 2 : 1;
    expect((await agent.get(`${URL}?current_item_id=${other}`)).body.data).toHaveLength(0);
    expect((await agent.get(`${URL}?current_item_id=${row.current_item.id}`)).body.data).toHaveLength(1);
  });

  it('create: field messages for the rule, then assigns and moves the employee to the first step', async () => {
    const agent = await signedIn();
    const bad = await agent.post(URL).send({ ...FORM, rotate_after_days: undefined });
    expect(bad.status).toBe(422);
    expect(bad.body.errors.rotate_after_days).toBe('Enter the number of days');
    expect((await agent.post(URL).send({ ...FORM, based_on: 'weekend' })).body.errors.rotate_every).toBe('Choose a weekday');
    expect((await agent.post(URL).send({ ...FORM, based_on: 'monthly', rotate_every: '32' })).body.errors.rotate_every).toBe('Choose a day of the month');
    expect((await agent.post(URL).send({ ...FORM, employee_ids: [] })).body.errors.employee_ids).toBe('Select at least one employee');
    expect(repo.create).not.toHaveBeenCalled();
    const response = await agent.post(URL).send(FORM);
    expect(response.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith('shift', expect.objectContaining({ employee_id: 11, rotation_id: 3, based_on: 'after', rotate_after_days: 7, rotate_every: null }), expect.anything());
  });

  it('create: an approved request only clashes from the rotation start date (checked from that day)', async () => {
    const agent = await signedIn();
    await agent.post(URL).send(FORM);
    expect(repo.openRequest).toHaveBeenLastCalledWith('shift', 11, FORM.start_date);
  });

  it('create: says under Employees why someone cannot be assigned', async () => {
    const agent = await signedIn();
    repo.activeFor.mockResolvedValue(ROW as never);
    expect((await agent.post(URL).send(FORM)).body.errors.employee_ids).toMatch(/Priya already has an active Rotating Shift Assign on "Morning \/ Night Rotation".*Archive or delete/);
    repo.activeFor.mockResolvedValue(undefined);
    repo.openRequest.mockResolvedValue({ id: 2, status: 'approved', requested_date: '2099-01-02' });
    expect((await agent.post(URL).send(FORM)).body.errors.employee_ids).toMatch(/approved shift request from 2 Jan 2099.*Reject it/);
    repo.openRequest.mockResolvedValue(undefined);
    repo.employee.mockResolvedValue({ id: 11, name: 'Priya', is_active: false });
    expect((await agent.post(URL).send(FORM)).body.errors.employee_ids).toBe('Priya is no longer active');
    repo.employee.mockResolvedValue({ id: 11, name: 'Priya', is_active: true });
    repo.rotation.mockResolvedValue({ id: 3, name: 'X', steps: 0 });
    expect((await agent.post(URL).send(FORM)).body.errors.rotation_id).toMatch(/no shifts yet/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('a pending request does not block an assignment: it is closed with a note; an approved one still blocks', async () => {
    const agent = await signedIn();
    repo.pendingRequestIds.mockResolvedValue([41, 42]);
    const response = await agent.post(URL).send(FORM);
    expect(response.status).toBe(201);
    expect(response.body.closed_requests).toBe(2);
    expect(repo.closeRequests).toHaveBeenCalledWith('shift', [41, 42], 5, expect.stringContaining('Morning / Night Rotation'), expect.anything());
    repo.closeRequests.mockClear(); repo.create.mockClear();
    repo.openRequest.mockResolvedValue({ id: 9, status: 'approved', requested_date: '2099-01-02' });
    const blocked = await agent.post(URL).send(FORM);
    expect(blocked.status).toBe(422);
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.closeRequests).not.toHaveBeenCalled();
  });

  it('start date in the past is refused (except for Super Admin)', async () => {
    const agent = await signedIn(grants('all', 'view', 'create'));
    expect((await agent.post(URL).send({ ...FORM, start_date: '2000-01-01' })).body.errors.start_date).toBe("The start date can't be in the past");
    expect((await (await signedIn()).post(URL).send({ ...FORM, start_date: '2000-01-01' })).status).toBe(201);
  });

  it('archive and unarchive; unarchive explains a clash', async () => {
    const agent = await signedIn();
    expect((await agent.post(`${URL}/5/archive`)).body).toMatchObject({ done: 1 });
    expect(repo.update).toHaveBeenCalledWith('shift', 5, expect.objectContaining({ is_active: false }), expect.anything());
    repo.findById.mockResolvedValue({ ...ROW, is_active: false, archived_on: '2026-12-01' } as never);
    expect((await agent.post(`${URL}/5/unarchive`)).body).toMatchObject({ done: 1 });
    expect(repo.update).toHaveBeenLastCalledWith('shift', 5, expect.objectContaining({ is_active: true, archived_on: null }), expect.anything());
    repo.activeFor.mockResolvedValue({ ...ROW, id: 9 } as never);
    const clash = await agent.post(`${URL}/5/unarchive`);
    expect(clash.status).toBe(409);
    expect(clash.body.message).toMatch(/already has an active/);
  });

  it('edit only while active; delete removes', async () => {
    const agent = await signedIn();
    expect((await agent.put(`${URL}/5`).send({ ...FORM, employee_ids: undefined })).status).toBe(200);
    repo.findById.mockResolvedValue({ ...ROW, is_active: false } as never);
    const res = await agent.put(`${URL}/5`).send(FORM);
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/Unarchive/);
    expect((await agent.delete(`${URL}/5`)).body).toEqual({ deleted: 1 });
  });

  it('roles: an employee only views; a manager with team scope can create; no grant = 403', async () => {
    const employee = await signedIn(grants('own', 'view'));
    expect((await employee.get(URL)).status).toBe(200);
    expect((await employee.get(URL)).body.data[0].can).toEqual({ edit: false, archive: false, delete: false });
    expect((await employee.get(`${URL}/options`)).status).toBe(200);
    expect((await employee.post(URL).send(FORM)).status).toBe(403);
    expect((await employee.delete(`${URL}/5`)).status).toBe(403);
    const manager = await signedIn(grants('direct_reports', 'view', 'create', 'edit', 'delete'));
    expect((await manager.post(URL).send({ ...FORM, start_date: '2099-01-01' })).status).toBe(201);
    expect((await (await signedIn(grants('own'))).get(URL)).status).toBe(403);
  });

  it('nobody but Super Admin assigns or changes their own rotation (a manager sees their own row read only)', async () => {
    const manager = await signedIn(grants('direct_reports', 'view', 'create', 'edit', 'delete')); // signed in as employee 9
    const own = { ...ROW, employee: person(9) };
    repo.list.mockResolvedValue([own, ROW] as never);
    repo.findById.mockResolvedValue(own as never);
    const rows = (await manager.get(URL)).body.data;
    expect(rows.find((row: { employee: { id: number } }) => row.employee.id === 9).can).toEqual({ edit: false, archive: false, delete: false });
    expect(rows.find((row: { employee: { id: number } }) => row.employee.id === 11).can).toEqual({ edit: true, archive: true, delete: true });
    const res = await manager.post(URL).send({ ...FORM, employee_ids: [9] });
    expect(res.status).toBe(422);
    expect(res.body.errors.employee_ids).toBe("You can't assign your own rotation. Your reporting manager or HR does that.");
    expect(repo.create).not.toHaveBeenCalled();
    expect((await manager.put(`${URL}/5`).send(FORM)).status).toBe(403);
    expect((await manager.post(`${URL}/5/archive`)).status).toBe(409);
    expect((await manager.delete(`${URL}/5`)).status).toBe(403);
    // The form does not offer them either.
    repo.options.mockResolvedValue({ employees: [{ id: 9 }, { id: 11 }], rotations: [] } as never);
    expect((await manager.get(`${URL}/options`)).body.employees).toEqual([{ id: 11 }]);
    // Super Admin may.
    repo.findById.mockResolvedValue(own as never);
    expect((await (await signedIn()).put(`${URL}/5`).send(FORM)).status).toBe(200);
  });

  it('view and status filters reach the repository (My / Team tabs, Active / Inactive pills)', async () => {
    const agent = await signedIn(grants('direct_reports', 'view'));
    await agent.get(`${URL}?view=mine&status=inactive`);
    expect(repo.list).toHaveBeenLastCalledWith('shift', expect.objectContaining({ view: 'mine', status: 'inactive' }), expect.anything());
    await agent.get(URL);
    expect(repo.list.mock.calls.at(-1)![1].status).toBeUndefined(); // no status = both
  });

  it('two creates at the same moment: the second is refused under Employees, not with a generic message', async () => {
    repo.create.mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: '23505', constraint: 'rotating_shift_assigns_one_active' }));
    const res = await (await signedIn()).post(URL).send(FORM);
    expect(res.status).toBe(409);
    expect(res.body.errors.employee_ids).toBe('An active Rotating Shift Assign for this employee already exists');
  });

  it('the job moves started rotations to today\'s step', async () => {
    const { rotationAssignService } = await import('../../../../src/services/employee/employee.rotationAssign.service.js');
    repo.started.mockResolvedValue([ROW] as never);
    expect(await rotationAssignService.runDue('shift', '2020-01-02')).toEqual({ changed: 1 });
    expect(repo.setWork).toHaveBeenCalledWith('shift', 11, expect.any(Number), expect.anything());
    repo.setWork.mockResolvedValue(false);
    expect(await rotationAssignService.runDue('shift')).toEqual({ changed: 0 });
  });
});
