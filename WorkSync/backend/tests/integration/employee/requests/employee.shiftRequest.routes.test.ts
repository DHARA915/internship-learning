import { rotationAssignRepository } from '../../../../src/repositories/employee/employee.rotationAssign.repository.js';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { shiftRequestRepository } from '../../../../src/repositories/employee/employee.shiftRequest.repository.js';
import { employeesInScope } from '../../../../src/repositories/access/access.scope.js';
import { adminUser } from '../../../fixtures/users.js';
import { shiftRequestService } from '../../../../src/services/employee/employee.shiftRequest.service.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.rotationAssign.repository.js', async (orig) => ({
  ...(await orig<object>()), rotationAssignRepository: { activeFor: vi.fn(async () => undefined) },
}));
vi.mock('../../../../src/repositories/employee/employee.shiftRequest.repository.js', () => ({
  shiftRequestRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({ fn: { now: () => 'now' } })),
    list: vi.fn(async () => []), findById: vi.fn(), raw: vi.fn(), inScope: vi.fn(async (ids: number[]) => new Set(ids)),
    employee: vi.fn(), shiftExists: vi.fn(async () => true), conflict: vi.fn(async () => undefined), create: vi.fn(async () => 7),
    update: vi.fn(), remove: vi.fn(async () => 1), setShift: vi.fn(), currentShift: vi.fn(), myShift: vi.fn(async () => ({ shift_name: 'Night Shift', till: null, back_to: null })), due: vi.fn(async () => ({ apply: [], revert: [] })), expire: vi.fn(async () => []),
    comments: vi.fn(async () => []), addComment: vi.fn(), options: vi.fn(async () => ({ employees: [], partners: [], shifts: [] })),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(shiftRequestRepository);
const inScope = vi.mocked(employeesInScope);
const rotation = vi.mocked(rotationAssignRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.shift_request.${action}`, scope }));
const EMPLOYEE = grants('own', 'view', 'create', 'edit');
const MANAGER = grants('direct_reports', 'view', 'approve');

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
const ROW = { id: 5, employee: person(11), shift_id: 2, requested_date: '2099-01-02', requested_till: '2099-01-03', reallocate: null, partner_response: null, status: 'requested' };
const FORM = { employee_id: 9, shift_id: 2, requested_date: '2099-01-02', requested_till: '2099-01-03', description: 'Classes' };

const ROTATION = { start_date: '2000-01-01', rotation: { id: 1, name: 'Morning / Night Rotation', steps: [] }, based_on: 'after', rotate_after_days: 7, rotate_every: null };

describe('/api/shift-requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rotation.activeFor.mockResolvedValue(undefined);
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.findById.mockResolvedValue(ROW as never);
    repo.raw.mockResolvedValue({ id: 5, employee_id: 11, shift_id: 2, previous_shift_id: 1, applied: false, reverted: false } as never);
    repo.employee.mockResolvedValue({ id: 9, name: 'E', is_active: true, shift_id: 1, reporting_manager_id: 2 });
    repo.conflict.mockResolvedValue(undefined);
    repo.inScope.mockImplementation(async (ids: number[]) => new Set(ids));
    inScope.mockResolvedValue(true);
  });

  it('a rotation only blocks requests whose days reach its start date', async () => {
    rotation.activeFor.mockResolvedValue({ ...ROTATION, start_date: '2098-06-01' } as never);
    const agent = await signedIn();
    // FORM runs 2099-01-02..03: after the start, so it clashes; a request ending before the start does not.
    expect((await agent.post('/api/shift-requests').send(FORM)).status).toBe(422);
    expect((await agent.post('/api/shift-requests').send({ ...FORM, requested_date: '2098-01-02', requested_till: '2098-01-03' })).status).toBe(201);
    expect((await agent.post('/api/shift-requests').send({ ...FORM, requested_date: '2098-01-02', requested_till: null, is_permanent: true })).status).toBe(422);
  });

  it('a rotation on the employee blocks a new request (message under Employee) and its approval', async () => {
    rotation.activeFor.mockResolvedValue(ROTATION as never);
    const agent = await signedIn();
    const res = await agent.post('/api/shift-requests').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.employee_id).toMatch(/Morning \/ Night Rotation.*rotate after 7 days.*Archive or delete/);
    expect(repo.create).not.toHaveBeenCalled();
    const approve = await agent.post('/api/shift-requests/5/approve');
    expect(approve.status).toBe(409);
    expect(approve.body.message).toMatch(/Morning \/ Night Rotation/);
  });

  it('comments: open requests take comments; rejected ones are view only', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/shift-requests/5/comments').send({ comment: 'Looks fine' })).status).toBe(201);
    expect(repo.addComment).toHaveBeenCalledTimes(1);
    repo.findById.mockResolvedValue({ ...ROW, status: 'canceled' } as never);
    expect((await agent.get('/api/shift-requests/5')).body.can.comment).toBe(false);
    expect((await agent.get('/api/shift-requests/5/comments')).status).toBe(200);
    const res = await agent.post('/api/shift-requests/5/comments').send({ comment: 'Too late' });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/viewed but not added/);
    expect(repo.addComment).toHaveBeenCalledTimes(1);
  });

  it("returns the signed-in employee's shift for the page badge", async () => {
    expect((await request(createApp()).get('/api/shift-requests/my-shift')).status).toBe(401);
    const res = await (await signedIn(EMPLOYEE)).get('/api/shift-requests/my-shift');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ shift_name: 'Night Shift', till: null, back_to: null });
    expect(repo.myShift).toHaveBeenCalledWith(9, expect.any(String));
  });

  it('live updates (/events) need a session and the view permission', async () => {
    expect((await request(createApp()).get('/api/shift-requests/events')).status).toBe(401);
    expect((await (await signedIn(grants('all', 'create'))).get('/api/shift-requests/events')).status).toBe(403);
  });

  it('requires a session and the view permission; lists with the view scope and row flags', async () => {
    expect((await request(createApp()).get('/api/shift-requests')).status).toBe(401);
    expect((await (await signedIn(grants('all', 'create'))).get('/api/shift-requests')).status).toBe(403);
    repo.list.mockResolvedValueOnce([ROW] as never);
    const res = await (await signedIn(MANAGER)).get('/api/shift-requests?tab=allocations&status=requested');
    expect(res.status).toBe(200);
    expect(repo.list).toHaveBeenLastCalledWith(expect.objectContaining({ tab: 'allocations', status: 'requested' }), { scope: 'direct_reports', employeeId: 9 });
    expect(res.body.data[0].can).toMatchObject({ approve: true, reject: true, edit: false, delete: false });
  });

  it('never lets anyone but Super Admin approve their own request', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    expect((await (await signedIn(MANAGER)).post('/api/shift-requests/5/approve')).status).toBe(403);
    expect((await (await signedIn()).post('/api/shift-requests/5/approve')).status).toBe(200);
  });

  it("doesn't let an employee reject their own request (only the approver can)", async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.get('/api/shift-requests/5')).body.can).toMatchObject({ reject: false, approve: false, edit: true });
    expect((await agent.post('/api/shift-requests/5/reject')).status).toBe(403);
    expect((await (await signedIn(MANAGER)).post('/api/shift-requests/5/reject')).status).toBe(403);
  });

  it('waits for the swap partner before approval; only the partner answers', async () => {
    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(12), partner_response: 'pending' } as never);
    const res = await (await signedIn()).post('/api/shift-requests/5/approve');
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/partner/);
    expect((await (await signedIn(MANAGER)).post('/api/shift-requests/5/respond').send({ available: true })).status).toBe(403);
    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(9), partner_response: 'pending' } as never);
    expect((await (await signedIn(EMPLOYEE)).post('/api/shift-requests/5/respond').send({ available: false })).status).toBe(200);
    expect(repo.update).toHaveBeenLastCalledWith(5, expect.objectContaining({ partner_response: 'not_available', status: 'canceled' }));
  });

  it("refuses days when the employee's or the swap partner's shift already changes (create, accept, approve)", async () => {
    const CONFLICT = { id: 3, shift_name: 'Night Shift', requested_date: '2099-01-01', requested_till: '2099-01-05', is_permanent: false, own: false };
    repo.employee.mockImplementation(async (id: number) => ({ id, name: id === 9 ? 'Hannah' : 'Priya', is_active: true, shift_id: id === 9 ? 1 : 2, reporting_manager_id: 2 }));
    repo.conflict.mockImplementation(async (id: number) => (id === 12 ? CONFLICT : undefined));
    const res = await (await signedIn()).post('/api/shift-requests').send({ ...FORM, reallocate_to: 12 });
    expect(res.status).toBe(422);
    expect(res.body.errors.reallocate_to).toBe('Priya already has an approved change to Night Shift for 1 Jan 2099 – 5 Jan 2099 (a shift swap). Choose other dates, or ask the manager to reject that request first.');
    expect(res.body.errors.requested_date).toBeUndefined();

    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(12), partner_response: 'available' } as never);
    const approve = await (await signedIn()).post('/api/shift-requests/5/approve');
    expect(approve.status).toBe(409);
    expect(approve.body.message).toMatch(/^E12 already has an approved change/);

    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(9), partner_response: 'pending' } as never);
    repo.conflict.mockResolvedValue({ ...CONFLICT, own: true, is_permanent: true, requested_till: null });
    const accept = await (await signedIn(EMPLOYEE)).post('/api/shift-requests/5/respond').send({ available: true });
    expect(accept.status).toBe(409);
    expect(accept.body.message).toBe('You already have an approved change to Night Shift from 1 Jan 2099 (permanent). Choose other dates, or ask the manager to reject that request first.');
  });

  it('lets an employee delete (withdraw) only their own pending request', async () => {
    const OWN_DELETE = grants('own', 'view', 'delete');
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    expect((await (await signedIn(OWN_DELETE)).delete('/api/shift-requests/5')).status).toBe(200);
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9), status: 'rejected' } as never);
    expect((await (await signedIn(OWN_DELETE)).delete('/api/shift-requests/5')).status).toBe(403);
  });

  it('reports the comments a request would take with it, for the delete-confirmation dialog', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(9) } as never);
    repo.comments.mockResolvedValue([{ id: 1, comment: 'Looks fine', user_name: 'Ahmed', created_at: '2027-01-01', mine: false }] as never);
    const OWN_DELETE = grants('own', 'view', 'delete');
    const employee = await signedIn(OWN_DELETE);
    const res = await employee.get('/api/shift-requests/5/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: "E9's shift request", blocked: [],
      related: [{ key: 'comments', label: 'Comments', count: 1, items: [{ label: 'Looks fine', sublabel: 'Ahmed' }] }],
    });
    const bulk = await employee.post('/api/shift-requests/usage').send({ ids: [5] });
    expect(bulk.body).toEqual(res.body);
    expect((await (await signedIn(EMPLOYEE)).get('/api/shift-requests/5/usage')).status).toBe(403);
  });

  it("doesn't let a manager reject a swap before the partner answers (Super Admin / HR with all scope still can)", async () => {
    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(12), partner_response: 'pending' } as never);
    expect((await (await signedIn(MANAGER)).post('/api/shift-requests/5/reject')).status).toBe(403);
    expect((await (await signedIn()).post('/api/shift-requests/5/reject')).status).toBe(200);
    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(12), partner_response: 'available' } as never);
    expect((await (await signedIn(MANAGER)).post('/api/shift-requests/5/reject')).status).toBe(200);
  });

  it('applies on approval when the date has come, and puts the shift back on a later reject', async () => {
    repo.findById.mockResolvedValue({ ...ROW, requested_date: '2000-01-01' } as never);
    expect((await (await signedIn()).post('/api/shift-requests/5/approve')).status).toBe(200);
    expect(repo.setShift).toHaveBeenCalledWith(11, 2, expect.anything());
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' } as never);
    repo.raw.mockResolvedValue({ id: 5, employee_id: 11, shift_id: 2, previous_shift_id: 1, applied: true, reverted: false } as never);
    repo.currentShift.mockResolvedValue(2);
    expect((await (await signedIn()).post('/api/shift-requests/5/reject')).status).toBe(200);
    expect(repo.setShift).toHaveBeenLastCalledWith(11, 1, expect.anything());
  });

  it("won't approve a request of an archived employee or swap partner, but still rejects it", async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee: person(11, false) } as never);
    const agent = await signedIn();
    const res = await agent.post('/api/shift-requests/5/approve');
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/no longer active/);
    expect((await agent.post('/api/shift-requests/5/reject')).status).toBe(200);
    repo.findById.mockResolvedValue({ ...ROW, reallocate: person(12, false), partner_response: 'available' } as never);
    expect((await agent.post('/api/shift-requests/5/approve')).body.message).toMatch(/partner is no longer active/);
  });

  it("refuses an approved request's delete and edit", async () => {
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' } as never);
    const agent = await signedIn();
    expect((await agent.delete('/api/shift-requests/5')).body.message).toMatch(/approved/);
    expect((await agent.put('/api/shift-requests/5').send(FORM)).status).toBe(403);
  });

  it('only the employee makes their own request: nobody raises one for someone else, not even Super Admin', async () => {
    const admin = await signedIn();
    const other = await admin.post('/api/shift-requests').send({ ...FORM, employee_id: 3 });
    expect(other.status).toBe(422);
    expect(other.body.errors.employee_id).toBe('Only the employee can make this request for themselves');
    expect((await admin.post('/api/shift-requests').send(FORM)).status).toBe(201);
    // An employee's form lists only themselves.
    await (await signedIn(EMPLOYEE)).get('/api/shift-requests/options');
    expect(repo.options).toHaveBeenLastCalledWith({ scope: 'own', employeeId: 9 });
  });

  it('validates the form: past date, till and other employees', async () => {
    const agent = await signedIn(EMPLOYEE);
    const past = await agent.post('/api/shift-requests').send({ ...FORM, requested_date: '2000-01-01' });
    expect(past.status).toBe(422);
    expect(past.body.errors.requested_date).toBeTruthy();
    expect((await agent.post('/api/shift-requests').send({ ...FORM, requested_till: null })).body.errors.requested_till).toBeTruthy();
    inScope.mockResolvedValueOnce(false);
    expect((await agent.post('/api/shift-requests').send({ ...FORM, employee_id: 3 })).status).toBe(403);
    expect((await agent.post('/api/shift-requests').send(FORM)).status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ employee_id: 9, previous_shift_id: 1, is_permanent: false }));
  });

  it('checks the swap partner works the requested shift and has the same reporting manager', async () => {
    const agent = await signedIn();
    repo.employee.mockImplementation(async (id: number) => ({ id, name: 'E', is_active: true, shift_id: id === 9 ? 1 : 3, reporting_manager_id: 2 }));
    expect((await agent.post('/api/shift-requests').send({ ...FORM, reallocate_to: 12 })).body.errors.reallocate_to).toMatch(/requested shift/);
    repo.employee.mockImplementation(async (id: number) => ({ id, name: 'E', is_active: true, shift_id: id === 9 ? 1 : 2, reporting_manager_id: id === 9 ? 2 : 5 }));
    expect((await agent.post('/api/shift-requests').send({ ...FORM, reallocate_to: 12 })).body.errors.reallocate_to).toMatch(/same reporting manager/);
    repo.employee.mockImplementation(async (id: number) => ({ id, name: 'E', is_active: true, shift_id: id === 9 ? 1 : 2, reporting_manager_id: id === 9 ? null : 5 }));
    expect((await agent.post('/api/shift-requests').send({ ...FORM, reallocate_to: 12 })).body.errors.reallocate_to).toMatch(/no reporting manager/);
    repo.employee.mockImplementation(async (id: number) => ({ id, name: 'E', is_active: true, shift_id: id === 9 ? 1 : 2, reporting_manager_id: 2 }));
    expect((await agent.post('/api/shift-requests').send({ ...FORM, reallocate_to: 12 })).status).toBe(201);
    expect(repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ reallocate_to: 12, partner_previous_shift_id: 2, partner_response: 'pending' }));
  });

  it('exports only with the export permission', async () => {
    expect((await (await signedIn(EMPLOYEE)).get('/api/shift-requests/export')).status).toBe(403);
    const res = await (await signedIn()).get('/api/shift-requests/export?tab=allocations');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
  });

  it('expires undecided requests first in the hourly run; an expired request offers no approve, reject or answer', async () => {
    repo.expire.mockResolvedValueOnce([3, 4]);
    expect(await shiftRequestService.runDue('2099-02-01')).toEqual({ expired: 2, applied: 0, reverted: 0 });
    expect(repo.expire).toHaveBeenCalledWith('2099-02-01');
    expect(repo.expire.mock.invocationCallOrder[0]).toBeLessThan(repo.due.mock.invocationCallOrder[0]!);
    const expired = { ...ROW, status: 'canceled', expired: true, reallocate: person(9), partner_response: 'pending' };
    repo.list.mockResolvedValueOnce([expired] as never);
    const res = await (await signedIn(MANAGER)).get('/api/shift-requests');
    expect(res.body.data[0].can).toMatchObject({ approve: false, reject: false, edit: false, respond: false });
  });
});
