import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { policyRepository } from '../../../../src/repositories/employee/employee.policy.repository.js';
import { adminUser } from '../../../fixtures/users.js';
import { removeUpload } from '../../../../src/utils/removeUpload.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.policy.repository.js', () => ({
  policyRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({ fn: { now: () => 'now()' } })),
    list: vi.fn(async () => []), findById: vi.fn(), isVisibleTo: vi.fn(async () => true), audience: vi.fn(async () => ({ employees: [], departments: [], job_positions: [] })),
    attachments: vi.fn(async () => []), countAttachments: vi.fn(async () => 0), create: vi.fn(async () => 7), update: vi.fn(async () => 1),
    setAudience: vi.fn(), audienceIds: vi.fn(async () => ({ employee_ids: [], department_ids: [], job_position_ids: [] })),
    remove: vi.fn(async () => []), addAttachments: vi.fn(), removeAttachment: vi.fn(), attachmentPolicy: vi.fn(),
    missing: vi.fn(async () => []), previewAudience: vi.fn(async () => ({ count: 0, employees: [] })),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(policyRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.policy.${action}`, scope: 'all' }));
const EMPLOYEE = grants('view');
const HR_EXECUTIVE = grants('view', 'create', 'edit');
const HR_MANAGER = grants('view', 'create', 'edit', 'publish', 'delete');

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

const POLICY = { id: 7, title: 'Leave Policy', body: '<p>Rules</p>', is_visible_to_all: true, is_published: true };
const FORM = { title: 'Leave Policy', body: '<p>Rules</p>', is_visible_to_all: true };

describe('/api/policies', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.findById.mockResolvedValue(POLICY as never);
    repo.missing.mockResolvedValue([]);
  });

  it('requires a session and the view permission', async () => {
    expect((await request(createApp()).get('/api/policies')).status).toBe(401);
    expect((await (await signedIn(grants('create'))).get('/api/policies')).status).toBe(403);
  });

  it('lists only what an employee may read, and everything for HR', async () => {
    await (await signedIn(EMPLOYEE)).get('/api/policies?search=leave');
    expect(repo.list).toHaveBeenLastCalledWith({ search: 'leave', readerId: 9, manage: false });
    await (await signedIn(HR_EXECUTIVE)).get('/api/policies');
    expect(repo.list).toHaveBeenLastCalledWith({ search: undefined, readerId: 9, manage: true });
  });

  it('hides a policy outside the employee audience (404) and never returns the audience to employees', async () => {
    repo.isVisibleTo.mockResolvedValueOnce(false);
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.get('/api/policies/7')).status).toBe(404);
    const response = await agent.get('/api/policies/7');
    expect(response.status).toBe(200);
    expect(response.body.audience).toBeUndefined();
    expect((await (await signedIn(HR_EXECUTIVE)).get('/api/policies/7')).body.audience).toBeDefined();
  });

  it('refuses every change for employees', async () => {
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.post('/api/policies').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/policies/7').send(FORM)).status).toBe(403);
    expect((await agent.patch('/api/policies/7/publish').send({ is_published: false })).status).toBe(403);
    expect((await agent.delete('/api/policies/7')).status).toBe(403);
    expect((await agent.post('/api/policies/audience-preview').send({})).status).toBe(403);
  });

  it('validates the form: title, empty body, empty audience, missing picks', async () => {
    const agent = await signedIn();
    const res = await agent.post('/api/policies').send({ title: ' ', body: '<p></p>', is_visible_to_all: false });
    expect(res.status).toBe(422);
    expect(res.body.errors.title).toMatch(/required/);
    expect(res.body.errors.employee_ids).toMatch(/at least one/);
    expect((await agent.post('/api/policies').send({ ...FORM, body: '<p> </p>' })).body.errors.body).toMatch(/required/);
    repo.missing.mockImplementation(async (table) => (table === 'departments' ? [4] : []));
    const gone = await agent.post('/api/policies').send({ ...FORM, is_visible_to_all: false, department_ids: [4] });
    expect(gone.body.errors.department_ids).toMatch(/no longer exist/);
  });

  it('strips scripts from the body and keeps formatting', async () => {
    await (await signedIn()).post('/api/policies').send({
      ...FORM, body: '<p style="text-align:center" onclick="x()">Hi <strong>all</strong><script>alert(1)</script></p><a href="javascript:x()">bad</a>',
    });
    const saved = repo.create.mock.calls[0]![0].body as string;
    expect(saved).toContain('<p style="text-align:center">Hi <strong>all</strong></p>');
    expect(saved).not.toMatch(/script|onclick|javascript/);
  });

  it('creates a draft with its audience; publishing on create needs the publish permission', async () => {
    const audience = { is_visible_to_all: false, employee_ids: [3, 3], department_ids: [2], job_position_ids: [] };
    const exec = await signedIn(HR_EXECUTIVE);
    const res = await exec.post('/api/policies').send({ ...FORM, ...audience });
    expect(res.status).toBe(201);
    expect(repo.create.mock.calls[0]![0]).toMatchObject({ is_published: false, published_at: null });
    expect(repo.setAudience).toHaveBeenCalledWith(7, expect.objectContaining({ employee_ids: [3], department_ids: [2] }), expect.anything());
    expect((await exec.post('/api/policies').send({ ...FORM, is_published: true })).status).toBe(403);
    expect((await (await signedIn(HR_MANAGER)).post('/api/policies').send({ ...FORM, is_published: true })).status).toBe(201);
  });

  it('publish to all clears the audience', async () => {
    await (await signedIn()).post('/api/policies').send({ ...FORM, is_visible_to_all: true, employee_ids: [3] });
    expect(repo.setAudience).toHaveBeenCalledWith(7, expect.objectContaining({ employee_ids: [], department_ids: [], job_position_ids: [] }), expect.anything());
  });

  it('HR Executive edits the text of a published policy but cannot change who sees it', async () => {
    const exec = await signedIn(HR_EXECUTIVE);
    expect((await exec.put('/api/policies/7').send({ ...FORM, title: 'Leave Policy 2026' })).status).toBe(200);
    const res = await exec.put('/api/policies/7').send({ ...FORM, is_visible_to_all: false, department_ids: [2] });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/Only HR Manager/);
    expect((await (await signedIn(HR_MANAGER)).put('/api/policies/7').send({ ...FORM, is_visible_to_all: false, department_ids: [2] })).status).toBe(200);
  });

  it('publishes only with the publish permission and an audience', async () => {
    expect((await (await signedIn(HR_EXECUTIVE)).patch('/api/policies/7/publish').send({ is_published: true })).status).toBe(403);
    repo.findById.mockResolvedValue({ ...POLICY, is_published: false, is_visible_to_all: false } as never);
    const manager = await signedIn(HR_MANAGER);
    const empty = await manager.patch('/api/policies/7/publish').send({ is_published: true });
    expect(empty.status).toBe(422);
    repo.audienceIds.mockResolvedValueOnce({ employee_ids: [3], department_ids: [], job_position_ids: [] });
    expect((await manager.patch('/api/policies/7/publish').send({ is_published: true })).status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(7, expect.objectContaining({ is_published: true }));
  });

  it('deletes only with the delete permission', async () => {
    expect((await (await signedIn(HR_EXECUTIVE)).delete('/api/policies/7')).status).toBe(403);
    expect((await (await signedIn(HR_MANAGER)).delete('/api/policies/7')).status).toBe(200);
    repo.findById.mockResolvedValueOnce(undefined as never);
    expect((await (await signedIn(HR_MANAGER)).delete('/api/policies/8')).status).toBe(404);
  });

  it('reports the attachments and audience a policy would take with it, for the delete-confirmation dialog', async () => {
    repo.attachments.mockResolvedValue([{ id: 1, file_name: 'handbook.pdf' }, { id: 2, file_name: 'form.docx' }] as never);
    repo.audience.mockResolvedValue({ employees: [{ id: 1, name: 'Olivia Reed' }], departments: [{ id: 1, name: 'Engineering' }], job_positions: [] } as never);
    const res = await (await signedIn(HR_MANAGER)).get('/api/policies/7/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: 'Leave Policy', blocked: [],
      related: [
        { key: 'attachments', label: 'Attachments', count: 2, items: [{ label: 'handbook.pdf' }, { label: 'form.docx' }] },
        { key: 'audience', label: 'Audience', count: 2 },
      ],
    });
    expect((await (await signedIn(HR_EXECUTIVE)).get('/api/policies/7/usage')).status).toBe(403);
    repo.findById.mockResolvedValueOnce(undefined as never);
    expect((await (await signedIn(HR_MANAGER)).get('/api/policies/8/usage')).status).toBe(404);
  });

  it('limits attachments to 5 per policy and checks file types', async () => {
    const agent = await signedIn();
    const pdf = Buffer.from('%PDF-1.4\n%test\n');
    repo.countAttachments.mockResolvedValueOnce(5);
    const full = await agent.post('/api/policies/7/attachments').attach('files', pdf, { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(full.status).toBe(422);
    expect(full.body.errors.files).toMatch(/at most 5/);
    const fake = await agent.post('/api/policies/7/attachments').attach('files', Buffer.from('not a pdf'), { filename: 'b.pdf', contentType: 'application/pdf' });
    expect(fake.status).toBe(422);
    repo.addAttachments.mockResolvedValueOnce([{ id: 1, file_name: 'a.pdf' }] as never);
    expect((await agent.post('/api/policies/7/attachments').attach('files', pdf, { filename: 'a.pdf', contentType: 'application/pdf' })).status).toBe(201);
    // The saved file is real (the repository is mocked): remove it so tests leave nothing in uploads/.
    repo.addAttachments.mock.calls[0]![0].forEach((call) => removeUpload(call.file_url));
  });

  it('previews the audience for HR', async () => {
    repo.previewAudience.mockResolvedValueOnce({ count: 11, employees: [] });
    const res = await (await signedIn(HR_EXECUTIVE)).post('/api/policies/audience-preview').send({ employee_ids: [3], department_ids: [2] });
    expect(res.body.count).toBe(11);
    expect(repo.previewAudience).toHaveBeenCalledWith({ employee_ids: [3], department_ids: [2], job_position_ids: [] });
  });
});
