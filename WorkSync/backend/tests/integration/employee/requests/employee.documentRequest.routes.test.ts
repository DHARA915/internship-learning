import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { documentRequestRepository } from '../../../../src/repositories/employee/employee.documentRequest.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.documentRequest.repository.js', () => ({
  documentRequestRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({ fn: { now: () => 'now' } })),
    listItems: vi.fn(async () => []), listGroups: vi.fn(async () => []), group: vi.fn(), item: vi.fn(), itemRaw: vi.fn(),
    groupItems: vi.fn(async () => []), groupEmployees: vi.fn(async () => []), inScope: vi.fn(async (ids: number[]) => new Set(ids)),
    activeEmployees: vi.fn(async (ids: number[]) => new Set(ids)), createGroup: vi.fn(async () => 3), updateGroup: vi.fn(async () => []),
    removeGroups: vi.fn(async () => []), updateItem: vi.fn(async () => true), removeItems: vi.fn(async () => []), userName: vi.fn(),
    addProfileDocument: vi.fn(), removeProfileDocument: vi.fn(), fileOwner: vi.fn(), options: vi.fn(async () => ({ employees: [] })),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(documentRequestRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.document_request.${action}`, scope }));
const EMPLOYEE = grants('own', 'view', 'upload');
const HR_EXEC = grants('all', 'view', 'create', 'edit');

async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

const person = (id: number) => ({ id, name: `E${id}`, badge_id: null, photo_url: null, is_active: true, department: null, job_position: null });
const GROUP = { id: 3, title: 'Passport', format: 'pdf', max_size_mb: 1, description: null, version: 2, updated_by_name: 'Ahmed', created_at: '2026-12-01' };
const ITEM = { id: 7, document_request_id: 3, employee: person(9), status: 'requested', file_url: null, file_name: null, version: 1, updated_by_name: null };
// HR never asks themselves (employee 9 is signed in): the people asked are others.
const FORM = { title: 'Passport', employee_ids: [10, 11], format: 'pdf', max_size_mb: 1, version: 2 };

describe('/api/document-requests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.group.mockResolvedValue(GROUP as never);
    repo.item.mockResolvedValue(ITEM as never);
    repo.listItems.mockResolvedValue([ITEM] as never);
    repo.listGroups.mockResolvedValue([GROUP] as never);
    repo.inScope.mockImplementation(async (ids: number[]) => new Set(ids));
    repo.updateItem.mockResolvedValue(true);
  });

  it('needs a session and the view permission; lists requests with their visible documents', async () => {
    expect((await request(createApp()).get('/api/document-requests')).status).toBe(401);
    expect((await (await signedIn(grants('all', 'create'))).get('/api/document-requests')).status).toBe(403);
    const res = await (await signedIn(EMPLOYEE)).get('/api/document-requests');
    expect(res.status).toBe(200);
    expect(repo.listItems).toHaveBeenCalledWith(expect.anything(), { scope: 'own', employeeId: 9 });
    expect(repo.listGroups).toHaveBeenCalledWith([3], undefined);
    expect(res.body.data[0]).toMatchObject({ id: 3, can: { edit: false, delete: false } });
    expect(res.body.data[0].items[0].can).toMatchObject({ upload: true, remove_file: false, approve: false, reject: false, delete: false });
  });

  it("filters like Horilla's Document Requests: name or badge, work info, status and requests", async () => {
    const admin = await signedIn();
    const queryString = 'name_or_badge=han&department_id=2&job_role_id=3&shift_id=1&work_type_id=4&reporting_manager_id=5&company_id=1&is_active=true&gender=Female&status=approved&request_ids=3,4';
    expect((await admin.get(`/api/document-requests?${queryString}`)).status).toBe(200);
    expect(repo.listItems).toHaveBeenLastCalledWith(expect.objectContaining({
      name_or_badge: 'han', department_id: 2, job_role_id: 3, shift_id: 1, work_type_id: 4, reporting_manager_id: 5, company_id: 1, is_active: 'true', gender: 'Female', status: 'approved', request_ids: '3,4',
    }), expect.anything());
    // Narrowed: only requests that still have a matching document; unfiltered: every request.
    expect(repo.listGroups).toHaveBeenLastCalledWith([3], undefined);
    await admin.get('/api/document-requests');
    expect(repo.listGroups).toHaveBeenLastCalledWith('all', undefined);
  });

  it('an employee cannot create requests; HR executive can create and edit but not delete', async () => {
    expect((await (await signedIn(EMPLOYEE)).post('/api/document-requests').send(FORM)).status).toBe(403);
    const testAgent = await signedIn(HR_EXEC);
    expect((await testAgent.post('/api/document-requests').send(FORM)).status).toBe(201);
    expect(repo.createGroup).toHaveBeenCalledWith(expect.objectContaining({ title: 'Passport', format: 'pdf' }), [10, 11]);
    expect((await testAgent.delete('/api/document-requests/3')).status).toBe(403);
    expect((await testAgent.post('/api/document-requests').send({ title: ' ', employee_ids: [] })).status).toBe(422);
  });

  it('refuses an edit made on an older version (two HR users editing at once): 409 naming who changed it', async () => {
    const testAgent = await signedIn(HR_EXEC);
    const res = await testAgent.put('/api/document-requests/3').send({ ...FORM, version: 1 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/changed by Ahmed/);
    expect(repo.updateGroup).not.toHaveBeenCalled();
    // Lost the race between the check and the save.
    repo.updateGroup.mockResolvedValueOnce(false);
    expect((await testAgent.put('/api/document-requests/3').send(FORM)).status).toBe(409);
    expect((await testAgent.put('/api/document-requests/3').send(FORM)).status).toBe(200);
  });

  it('does not remove an employee whose document is already decided', async () => {
    repo.groupItems.mockResolvedValue([{ id: 8, employee_id: 11, status: 'approved' }] as never);
    expect((await (await signedIn(HR_EXEC)).put('/api/document-requests/3').send({ ...FORM, employee_ids: [9] })).status).toBe(422);
  });

  it('checks the requested format and size; stale uploads get 409', async () => {
    const emp = await signedIn(EMPLOYEE);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const wrong = await emp.put('/api/document-requests/items/7').attach('file', png, { filename: 'a.png', contentType: 'image/png' });
    expect(wrong.status).toBe(422);
    expect(wrong.body.errors.file).toMatch(/PDF/);
    expect((await emp.put('/api/document-requests/items/7').field('issue_date', '2026-01-01')).status).toBe(422);
    expect((await emp.put('/api/document-requests/items/7').field('version', '5').field('issue_date', '2026-01-01')).status).toBe(409);
    expect(repo.updateItem).not.toHaveBeenCalled();
  });

  it('refuses an issue date in the future', async () => {
    const emp = await signedIn(EMPLOYEE);
    const res = await emp.put('/api/document-requests/items/7').field('version', '1').field('issue_date', '2099-01-01');
    expect(res.status).toBe(422);
    expect(res.body.errors.issue_date).toBe('Issue date cannot be in the future');
    expect(repo.updateItem).not.toHaveBeenCalled();
  });

  it('only pending documents can be changed by the employee; approve needs a file and never one\'s own', async () => {
    repo.item.mockResolvedValue({ ...ITEM, status: 'approved', file_url: '/uploads/document-requests/x.pdf' } as never);
    const emp = await signedIn(EMPLOYEE);
    expect((await emp.put('/api/document-requests/items/7').field('issue_date', '2026-01-01')).status).toBe(403);
    expect((await emp.delete('/api/document-requests/items/7/file')).status).toBe(403);
    expect((await emp.post('/api/document-requests/items/7/approve').send({})).status).toBe(403);
    repo.item.mockResolvedValue(ITEM as never);
    const manager = await signedIn([...EMPLOYEE, ...grants('all', 'approve')]);
    expect((await manager.post('/api/document-requests/items/7/approve').send({})).status).toBe(403);
  });

  it('only the employee uploads, changes or removes their own document: never Admin or HR on their behalf', async () => {
    repo.item.mockResolvedValue({ ...ITEM, employee: person(11), file_url: '/uploads/document-requests/x.pdf' } as never);
    for (const agent of [await signedIn(), await signedIn([...EMPLOYEE, ...grants('all', 'upload', 'approve', 'delete')])]) {
      expect((await agent.get('/api/document-requests/items/7')).body.can).toMatchObject({ upload: false, remove_file: false, approve: true, reject: true });
      const res = await agent.put('/api/document-requests/items/7').field('issue_date', '2026-01-01');
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Only the employee/);
      expect((await agent.delete('/api/document-requests/items/7/file')).status).toBe(403);
    }
    expect(repo.updateItem).not.toHaveBeenCalled();
  });

  it('request again: only a rejected document, by an approver; back to pending without the file, reason kept', async () => {
    const rejected = { ...ITEM, employee: person(11), status: 'rejected', file_url: '/uploads/document-requests/x.pdf', reject_reason: 'Blurry' };
    repo.item.mockResolvedValue(rejected as never);
    expect((await (await signedIn(HR_EXEC)).post('/api/document-requests/items/7/request-again').send({})).status).toBe(403);
    const admin = await signedIn();
    expect((await admin.get('/api/document-requests/items/7')).body.can.request_again).toBe(true);
    expect((await admin.post('/api/document-requests/items/7/request-again').send({ version: 1 })).status).toBe(200);
    expect(repo.updateItem).toHaveBeenCalledWith(7, 1, expect.objectContaining({ status: 'requested', file_url: null, decided_by: null }));
    expect(repo.updateItem.mock.calls[0]![2]).not.toHaveProperty('reject_reason');
    repo.item.mockResolvedValue({ ...rejected, status: 'approved' } as never);
    expect((await admin.post('/api/document-requests/items/7/request-again').send({})).status).toBe(403);
  });

  it('reject needs a reason and takes an approved document back out of the profile', async () => {
    repo.item.mockResolvedValue({ ...ITEM, employee: person(11), status: 'approved', file_url: '/uploads/document-requests/x.pdf' } as never);
    const admin = await signedIn();
    expect((await admin.post('/api/document-requests/items/7/reject').send({})).status).toBe(422);
    expect((await admin.post('/api/document-requests/items/7/reject').send({ reason: 'Blurry' })).status).toBe(200);
    expect(repo.updateItem).toHaveBeenCalledWith(7, 1, expect.objectContaining({ status: 'rejected', reject_reason: 'Blurry' }), expect.anything());
    expect(repo.removeProfileDocument).toHaveBeenCalledWith(7, expect.anything());
  });

  it('live updates (/events) need the view permission', async () => {
    expect((await (await signedIn(grants('all', 'create'))).get('/api/document-requests/events')).status).toBe(403);
  });

  it('reports the employees a document request would take with it, for the delete-confirmation dialog', async () => {
    repo.listItems.mockResolvedValue([ITEM, { ...ITEM, id: 8, employee: person(11), status: 'approved' }] as never);
    const admin = await signedIn();
    const res = await admin.get('/api/document-requests/3/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: 'Passport', blocked: [],
      related: [{ key: 'employees', label: 'Employees', count: 2, items: [{ label: 'E9', sublabel: 'Requested' }, { label: 'E11', sublabel: 'Approved' }] }],
    });
    repo.group.mockResolvedValueOnce(undefined as never);
    expect((await admin.get('/api/document-requests/77/usage')).status).toBe(404);
    // Switching the signed-in agent's grants last: signedIn() changes what the shared access mock returns for every agent.
    expect((await (await signedIn(HR_EXEC)).get('/api/document-requests/3/usage')).status).toBe(403);
  });

  it('reports the employees several document requests would take with them, for a bulk delete-confirmation dialog', async () => {
    repo.listItems.mockImplementation(async (_filters, _ctx, requestId) => (requestId === 3 ? [ITEM] : [{ ...ITEM, id: 8, employee: person(11), status: 'approved' }]) as never);
    repo.group.mockImplementation(async (id) => (id === 4 ? { ...GROUP, id: 4, title: 'Visa' } : GROUP) as never);
    const admin = await signedIn();
    const res = await admin.post('/api/document-requests/usage').send({ ids: [3, 4] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: '2 document requests', blocked: [],
      related: [{ key: 'employees', label: 'Employees', count: 2, items: [{ label: 'E9', sublabel: 'Requested' }, { label: 'E11', sublabel: 'Approved' }] }],
    });
  });
});
