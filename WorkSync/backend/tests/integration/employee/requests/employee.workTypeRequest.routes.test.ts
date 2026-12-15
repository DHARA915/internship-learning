import { rotationAssignRepository } from '../../../../src/repositories/employee/employee.rotationAssign.repository.js';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { workTypeRequestRepository } from '../../../../src/repositories/employee/employee.workTypeRequest.repository.js';
import { employeesInScope } from '../../../../src/repositories/access/access.scope.js';
import { workTypeRequestService } from '../../../../src/services/employee/employee.workTypeRequest.service.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.rotationAssign.repository.js', async (orig) => ({
  ...(await orig<object>()), rotationAssignRepository: { activeFor: vi.fn(async () => undefined) },
}));
vi.mock('../../../../src/repositories/employee/employee.workTypeRequest.repository.js', () => ({
  workTypeRequestRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({ fn: { now: () => 'now' } })),
    list: vi.fn(async () => []), findById: vi.fn(), raw: vi.fn(), inScope: vi.fn(async (ids: number[]) => new Set(ids)),
    employee: vi.fn(), workTypeExists: vi.fn(async () => true), conflict: vi.fn(async () => undefined), create: vi.fn(async () => 7),
    update: vi.fn(), remove: vi.fn(async () => 1), setWorkType: vi.fn(), currentWorkType: vi.fn(),
    due: vi.fn(async () => ({ apply: [], revert: [] })), expire: vi.fn(async () => []),
    comments: vi.fn(async () => []), addComment: vi.fn(), myWorkType: vi.fn(async () => ({ work_type_name: 'Remote', till: '2099-01-03', back_to: 'Hybrid' })), options: vi.fn(async () => ({ employees: [], workTypes: [] })),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(workTypeRequestRepository);
const inScope = vi.mocked(employeesInScope);
const rotation = vi.mocked(rotationAssignRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.work_type_request.${action}`, scope }));
const EMPLOYEE = grants('own', 'view', 'create', 'edit', 'delete');
const MANAGER = [...EMPLOYEE, ...grants('direct_reports', 'view', 'approve')];

/** Signs in as a user linked to employee 9; no grants = Super Admin. */
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

const person = (id: number, is_active = true) => ({ id, name: `E${id}`, badge_id: null, photo_url: null, is_active, department: null, job_position: null });
const ROW = { id: 5, employee: person(11), work_type_id: 2, requested_date: '2099-01-02', requested_till: '2099-01-03', status: 'requested' };
const FORM = { employee_id: 9, work_type_id: 2, requested_date: '2099-01-02', requested_till: '2099-01-03', description: 'Renovation' };

const ROTATION = { start_date: '2000-01-01', rotation: { id: 1, name: 'Morning / Night Rotation', steps: [] }, based_on: 'after', rotate_after_days: 7, rotate_every: null };

describe('/api/work-type-requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rotation.activeFor.mockResolvedValue(undefined);
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.findById.mockResolvedValue(ROW as never);
    repo.raw.mockResolvedValue({ id: 5, employee_id: 11, work_type_id: 2, previous_work_type_id: 1, applied: false, reverted: false } as never);
    repo.employee.mockResolvedValue({ id: 9, name: 'Hannah', is_active: true, work_type_id: 1 });
    repo.conflict.mockResolvedValue(undefined);
    repo.inScope.mockImplementation(async (ids: number[]) => new Set(ids));
    inScope.mockResolvedValue(true);
  });

  it('a rotation only blocks requests whose days reach its start date', async () => {
    rotation.activeFor.mockResolvedValue({ ...ROTATION, start_date: '2098-06-01' } as never);
    const agent = await signedIn();
    // FORM runs 2099-01-02..03: after the start, so it clashes; a request ending before the start does not.
    expect((await agent.post('/api/work-type-requests').send(FORM)).status).toBe(422);
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, requested_date: '2098-01-02', requested_till: '2098-01-03' })).status).toBe(201);
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, requested_date: '2098-01-02', requested_till: null, is_permanent: true })).status).toBe(422);
  });

  it('a rotation on the employee blocks a new request (message under Employee) and its approval', async () => {
    rotation.activeFor.mockResolvedValue(ROTATION as never);
    const agent = await signedIn();
    const res = await agent.post('/api/work-type-requests').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.employee_id).toMatch(/Morning \/ Night Rotation.*rotate after 7 days.*Archive or delete/);
    expect(repo.create).not.toHaveBeenCalled();
    const approve = await agent.post('/api/work-type-requests/5/approve');
    expect(approve.status).toBe(409);
    expect(approve.body.message).toMatch(/Morning \/ Night Rotation/);
  });

  it('comments: open requests take comments; rejected ones are view only', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/work-type-requests/5/comments').send({ comment: 'Looks fine' })).status).toBe(201);
    expect(repo.addComment).toHaveBeenCalledTimes(1);
    repo.findById.mockResolvedValue({ ...ROW, status: 'canceled' } as never);
    expect((await agent.get('/api/work-type-requests/5')).body.can.comment).toBe(false);
    expect((await agent.get('/api/work-type-requests/5/comments')).status).toBe(200);
    const res = await agent.post('/api/work-type-requests/5/comments').send({ comment: 'Too late' });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/viewed but not added/);
    expect(repo.addComment).toHaveBeenCalledTimes(1);
  });

  it('my-work-type: the signed-in employee\'s current work type (and the temporary end)', async () => {
    const agent = await signedIn(EMPLOYEE);
    const res = await agent.get('/api/work-type-requests/my-work-type');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ work_type_name: 'Remote', till: '2099-01-03', back_to: 'Hybrid' });
    expect(repo.myWorkType).toHaveBeenCalledWith(9, expect.any(String));
  });

  it('my-work-type: needs the view permission', async () => {
    const agent = await signedIn(grants('own', 'create'));
    expect((await agent.get('/api/work-type-requests/my-work-type')).status).toBe(403);
  });

  it('requires a session and the view permission; lists with the view scope, My / Team views and row flags', async () => {
    expect((await request(createApp()).get('/api/work-type-requests')).status).toBe(401);
    expect((await (await signedIn(grants('all', 'create'))).get('/api/work-type-requests')).status).toBe(403);
    repo.list.mockResolvedValueOnce([ROW] as never);
    const res = await (await signedIn(MANAGER)).get('/api/work-type-requests?view=team');
    expect(res.status).toBe(200);
    expect(repo.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }), { scope: 'direct_reports', employeeId: 9 });
    expect(res.body.data[0].can).toMatchObject({ approve: true, reject: true });
  });

  it('live updates (/events) need a session and the view permission', async () => {
    expect((await request(createApp()).get('/api/work-type-requests/events')).status).toBe(401);
    expect((await (await signedIn(grants('all', 'create'))).get('/api/work-type-requests/events')).status).toBe(403);
  });

  it("only the approver decides: never one's own request (Super Admin excepted), never an employee", async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    const employee = await signedIn(EMPLOYEE);
    expect((await employee.get('/api/work-type-requests/5')).body.can).toMatchObject({ approve: false, reject: false, edit: true, delete: true });
    expect((await employee.post('/api/work-type-requests/5/approve')).status).toBe(403);
    expect((await employee.post('/api/work-type-requests/5/reject')).status).toBe(403);
    expect((await (await signedIn(MANAGER)).post('/api/work-type-requests/5/approve')).status).toBe(403);
    expect((await (await signedIn()).post('/api/work-type-requests/5/approve')).status).toBe(200);
  });

  it("lets a manager decide only requests within their team's scope", async () => {
    repo.inScope.mockImplementation(async () => new Set());
    const res = await (await signedIn(MANAGER)).post('/api/work-type-requests/5/approve');
    expect(res.status).toBe(403);
    repo.inScope.mockImplementation(async (ids: number[]) => new Set(ids));
    expect((await (await signedIn(MANAGER)).post('/api/work-type-requests/5/approve')).status).toBe(200);
  });

  it('lets an employee edit and delete only their own pending request', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    expect((await (await signedIn(EMPLOYEE)).put('/api/work-type-requests/5').send(FORM)).status).toBe(200);
    expect((await (await signedIn(EMPLOYEE)).delete('/api/work-type-requests/5')).status).toBe(200);
    for (const status of ['approved', 'canceled']) {
      repo.findById.mockResolvedValue({ ...ROW, employee: person(9), status } as never);
      const agent = await signedIn(EMPLOYEE);
      expect((await agent.put('/api/work-type-requests/5').send(FORM)).status).toBe(403);
      expect((await agent.delete('/api/work-type-requests/5')).status).toBe(403);
    }
  });

  it('reports the comments a request would take with it, for the delete-confirmation dialog', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    repo.comments.mockResolvedValue([{ id: 1, comment: 'Looks fine', user_name: 'Ahmed', created_at: '2027-01-01', mine: false }] as never);
    const employee = await signedIn(EMPLOYEE);
    const res = await employee.get('/api/work-type-requests/5/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: "E9's work type request", blocked: [],
      related: [{ key: 'comments', label: 'Comments', count: 1, items: [{ label: 'Looks fine', sublabel: 'Ahmed' }] }],
    });
    const bulk = await employee.post('/api/work-type-requests/usage').send({ ids: [5] });
    expect(bulk.body).toEqual(res.body);
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9), status: 'approved' } as never);
    expect((await employee.get('/api/work-type-requests/5/usage')).status).toBe(403);
  });

  it('applies on approval when the date has come, and puts the work type back on a later reject', async () => {
    repo.findById.mockResolvedValue({ ...ROW, requested_date: '2000-01-01' } as never);
    repo.currentWorkType.mockResolvedValue(1);
    expect((await (await signedIn()).post('/api/work-type-requests/5/approve')).status).toBe(200);
    expect(repo.setWorkType).toHaveBeenCalledWith(11, 2, expect.anything());
    expect(repo.update).toHaveBeenCalledWith(5, expect.objectContaining({ applied: true, previous_work_type_id: 1 }), expect.anything());
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' } as never);
    repo.raw.mockResolvedValue({ id: 5, employee_id: 11, work_type_id: 2, previous_work_type_id: 1, applied: true, reverted: false } as never);
    repo.currentWorkType.mockResolvedValue(2);
    expect((await (await signedIn()).post('/api/work-type-requests/5/reject')).status).toBe(200);
    expect(repo.setWorkType).toHaveBeenLastCalledWith(11, 1, expect.anything());
  });

  it('a future approval waits for the hourly job; a revert never overwrites a work type changed by hand', async () => {
    expect((await (await signedIn()).post('/api/work-type-requests/5/approve')).status).toBe(200);
    expect(repo.setWorkType).not.toHaveBeenCalled();
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' } as never);
    repo.raw.mockResolvedValue({ id: 5, employee_id: 11, work_type_id: 2, previous_work_type_id: 1, applied: true, reverted: false } as never);
    repo.currentWorkType.mockResolvedValue(4);
    expect((await (await signedIn()).post('/api/work-type-requests/5/reject')).status).toBe(200);
    expect(repo.setWorkType).not.toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith(5, { reverted: true }, expect.anything());
  });

  it('refuses days already covered by an approved change (create and approve)', async () => {
    const CONFLICT = { id: 3, work_type_name: 'Work From Home', requested_date: '2099-01-01', requested_till: '2099-01-05', is_permanent: false };
    repo.conflict.mockResolvedValue(CONFLICT);
    const res = await (await signedIn()).post('/api/work-type-requests').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.requested_date).toBe('Hannah already has an approved change to Work From Home for 1 Jan 2099 – 5 Jan 2099. Choose other dates, or ask the manager to reject that request first.');
    const approve = await (await signedIn()).post('/api/work-type-requests/5/approve');
    expect(approve.status).toBe(409);
  });

  it("won't approve an archived employee's request, but still rejects it", async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(11, false) } as never);
    const agent = await signedIn();
    const res = await agent.post('/api/work-type-requests/5/approve');
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/no longer active/);
    expect((await agent.post('/api/work-type-requests/5/reject')).status).toBe(200);
  });

  it('only the employee makes their own request: nobody raises one for someone else, not even Super Admin', async () => {
    const admin = await signedIn();
    const other = await admin.post('/api/work-type-requests').send({ ...FORM, employee_id: 3 });
    expect(other.status).toBe(422);
    expect(other.body.errors.employee_id).toBe('Only the employee can make this request for themselves');
    expect((await admin.post('/api/work-type-requests').send(FORM)).status).toBe(201);
    // An employee's form lists only themselves.
    await (await signedIn(EMPLOYEE)).get('/api/work-type-requests/options');
    expect(repo.options).toHaveBeenLastCalledWith({ scope: 'own', employeeId: 9 });
  });

  it('validates the form: current work type, past date, till and other employees', async () => {
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, work_type_id: 1 })).body.errors.work_type_id).toMatch(/already has this work type/);
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, requested_date: '2000-01-01' })).body.errors.requested_date).toBeTruthy();
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, requested_till: null })).body.errors.requested_till).toBeTruthy();
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, requested_till: '2099-01-01' })).body.errors.requested_till).toMatch(/on or after/);
    inScope.mockResolvedValueOnce(false);
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, employee_id: 3 })).status).toBe(403);
    expect((await agent.post('/api/work-type-requests').send({ ...FORM, is_permanent: true, requested_till: null })).status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ employee_id: 9, previous_work_type_id: 1, is_permanent: true, requested_till: null }));
  });

  it('expires undecided requests first in the hourly run', async () => {
    repo.expire.mockResolvedValueOnce([3]);
    expect(await workTypeRequestService.runDue('2099-02-01')).toEqual({ expired: 1, applied: 0, reverted: 0 });
    expect(repo.expire.mock.invocationCallOrder[0]).toBeLessThan(repo.due.mock.invocationCallOrder[0]!);
  });

  it('exports only with the export permission', async () => {
    expect((await (await signedIn(EMPLOYEE)).get('/api/work-type-requests/export')).status).toBe(403);
    const res = await (await signedIn()).get('/api/work-type-requests/export');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
  });
});
