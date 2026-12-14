import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { faqRepository } from '../../../../src/repositories/employee/employee.faq.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.faq.repository.js', () => ({
  faqRepository: {
    transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({})),
    categories: vi.fn(async () => []), findCategory: vi.fn(), createCategory: vi.fn(async () => 3), updateCategory: vi.fn(), removeCategory: vi.fn(), categoryFaqQuestions: vi.fn(async () => []),
    faqs: vi.fn(async () => []), findFaq: vi.fn(), createFaq: vi.fn(async () => 9), updateFaq: vi.fn(), setTags: vi.fn(), removeFaq: vi.fn(),
    tags: vi.fn(async () => []), createTag: vi.fn(async (row: object) => ({ id: 4, ...row })), missingTags: vi.fn(async () => []), tagCount: vi.fn(async () => 1),
    findTag: vi.fn(), updateTag: vi.fn(), removeTag: vi.fn(async () => 2), tagFaqQuestions: vi.fn(async () => []),
    templates: vi.fn(async () => []), templatesByIds: vi.fn(async () => []), categoryIdByTitle: vi.fn(), tagByName: vi.fn(), faqExists: vi.fn(async () => false),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(faqRepository);

const grants = (...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.faq.${action}`, scope: 'all' }));
const EMPLOYEE = grants('view');
const items = grants('view', 'create', 'edit', 'delete');

async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  if (grant) access.expand.mockResolvedValue({ roles: [{ id: 4, key: 'custom', name: 'Custom', grants_all: false }], grants: grant, fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

const CATEGORY = { id: 3, title: 'Leave', description: null, faq_count: 2 };
const FAQ = { id: 9, category_id: 3, category_title: 'Leave', question: 'How?', answer: 'Like this.', tags: [] };

describe('/api/faq', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.findCategory.mockResolvedValue(CATEGORY as never);
    repo.findFaq.mockResolvedValue(FAQ as never);
    repo.missingTags.mockResolvedValue([]);
  });

  it('requires a session and the view permission', async () => {
    expect((await request(createApp()).get('/api/faq/categories')).status).toBe(401);
    expect((await (await signedIn(grants('create'))).get('/api/faq/categories')).status).toBe(403);
  });

  it('lets employees read categories, FAQs (search + tags) and tags', async () => {
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.get('/api/faq/categories?search=lea')).status).toBe(200);
    expect(repo.categories).toHaveBeenCalledWith('lea');
    expect((await agent.get('/api/faq/categories/3/faqs?search=apply&tag_ids=1,2')).status).toBe(200);
    expect(repo.faqs).toHaveBeenLastCalledWith({ categoryId: 3, search: 'apply', tagIds: [1, 2] });
    expect((await agent.get('/api/faq/faqs?search=leave')).status).toBe(200);
    expect(repo.faqs).toHaveBeenLastCalledWith({ categoryId: undefined, search: 'leave', tagIds: [] });
    expect((await agent.get('/api/faq/tags')).status).toBe(200);
  });

  it('refuses every change for employees', async () => {
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.post('/api/faq/categories').send({ title: 'X' })).status).toBe(403);
    expect((await agent.put('/api/faq/categories/3').send({ title: 'X' })).status).toBe(403);
    expect((await agent.delete('/api/faq/categories/3')).status).toBe(403);
    expect((await agent.post('/api/faq/faqs').send({ category_id: 3, question: 'Q', answer: 'A' })).status).toBe(403);
    expect((await agent.put('/api/faq/faqs/9').send({ category_id: 3, question: 'Q', answer: 'A' })).status).toBe(403);
    expect((await agent.delete('/api/faq/faqs/9')).status).toBe(403);
    expect((await agent.post('/api/faq/tags').send({ name: 'New' })).status).toBe(403);
  });

  it('validates categories and FAQs', async () => {
    const agent = await signedIn(items);
    expect((await agent.post('/api/faq/categories').send({ title: ' ' })).body.errors.title).toMatch(/required/);
    const bad = await agent.post('/api/faq/faqs').send({ category_id: 3, question: '', answer: '' });
    expect(bad.status).toBe(422);
    expect(bad.body.errors).toMatchObject({ question: expect.stringMatching(/required/), answer: expect.stringMatching(/required/) });
    repo.findCategory.mockResolvedValueOnce(undefined as never);
    expect((await agent.post('/api/faq/faqs').send({ category_id: 99, question: 'Q', answer: 'A' })).body.errors.category_id).toBeDefined();
    repo.missingTags.mockResolvedValueOnce([5]);
    expect((await agent.post('/api/faq/faqs').send({ category_id: 3, question: 'Q', answer: 'A', tag_ids: [5] })).body.errors.tag_ids).toBeDefined();
  });

  it('HR creates, edits and deletes categories and FAQs with their tags', async () => {
    const agent = await signedIn(items);
    expect((await agent.post('/api/faq/categories').send({ title: ' Leave ', description: '' })).status).toBe(201);
    expect(repo.createCategory).toHaveBeenCalledWith(expect.objectContaining({ title: 'Leave', description: null }));
    expect((await agent.put('/api/faq/categories/3').send({ title: 'Leave 2' })).status).toBe(200);
    expect((await agent.post('/api/faq/faqs').send({ category_id: 3, question: 'Q', answer: 'A', tag_ids: [1, 1, 2] })).status).toBe(201);
    expect(repo.setTags).toHaveBeenCalledWith(9, [1, 2], {});
    expect((await agent.put('/api/faq/faqs/9').send({ category_id: 3, question: 'Q2', answer: 'A', tag_ids: [] })).status).toBe(200);
    expect((await agent.delete('/api/faq/faqs/9')).status).toBe(200);
    const del = await agent.delete('/api/faq/categories/3');
    expect(del.body).toEqual({ deleted: 1, faqs: 2 });
  });

  it('reports the FAQs a category would take with it, for the delete-confirmation dialog', async () => {
    repo.categoryFaqQuestions.mockResolvedValue(['How do I apply for leave?', 'What is the notice period?']);
    const res = await (await signedIn(items)).get('/api/faq/categories/3/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: 'Leave', blocked: [],
      related: [{ key: 'faqs', label: 'FAQs', count: 2, items: [{ label: 'How do I apply for leave?' }, { label: 'What is the notice period?' }] }],
    });
    expect((await (await signedIn(EMPLOYEE)).get('/api/faq/categories/3/usage')).status).toBe(403);
    repo.findCategory.mockResolvedValueOnce(undefined as never);
    expect((await (await signedIn(items)).get('/api/faq/categories/77/usage')).status).toBe(404);
  });

  it('creates tags with a colour and answers 404 for missing records', async () => {
    const agent = await signedIn(items);
    const tag = await agent.post('/api/faq/tags').send({ name: 'Urgent' });
    expect(tag.status).toBe(201);
    expect(tag.body.color).toMatch(/^#[0-9a-f]{6}$/);
    repo.findFaq.mockResolvedValueOnce(undefined as never);
    expect((await agent.delete('/api/faq/faqs/77')).status).toBe(404);
    repo.findCategory.mockResolvedValueOnce(undefined as never);
    expect((await agent.get('/api/faq/categories/77/faqs')).status).toBe(404);
  });

  it('Load FAQs: only for FAQ creators', async () => {
    const agent = await signedIn(EMPLOYEE);
    expect((await agent.get('/api/faq/templates')).status).toBe(403);
    expect((await agent.post('/api/faq/templates/load').send({ template_ids: [1] })).status).toBe(403);
    expect((await (await signedIn(items)).get('/api/faq/templates')).status).toBe(200);
  });

  it('Load FAQs: creates missing categories and tags once, and skips questions already there', async () => {
    repo.templatesByIds.mockResolvedValueOnce([
      { id: 1, category: 'Asset', question: 'How do I request an asset?', answer: 'Ask.', tags: ['Asset', 'Request'] },
      { id: 2, category: 'Asset', question: 'How do I return an asset?', answer: 'Return it.', tags: ['Asset'] },
      { id: 3, category: 'Leave', question: 'How?', answer: 'Like this.', tags: [] },
    ]);
    repo.categoryIdByTitle.mockImplementation(async (title) => (title === 'Leave' ? 3 : undefined));
    repo.tagByName.mockImplementation(async (name) => (name === 'Request' ? { id: 7, name, color: '#000000' } : undefined));
    repo.createCategory.mockResolvedValueOnce(5);
    repo.faqExists.mockImplementation(async (categoryId) => categoryId === 3);
    const agent = await signedIn(items);
    expect((await agent.post('/api/faq/templates/load').send({ template_ids: [] })).status).toBe(422);
    const res = await agent.post('/api/faq/templates/load').send({ template_ids: [1, 2, 3, 3] });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ added: 2, skipped: ['How?'] });
    expect(repo.createCategory).toHaveBeenCalledTimes(1);
    expect(repo.createCategory.mock.calls[0]![0]).toMatchObject({ title: 'Asset' });
    expect(repo.createTag).toHaveBeenCalledTimes(1);
    expect(repo.setTags).toHaveBeenNthCalledWith(1, 9, [4, 7], expect.anything());
    expect(repo.setTags).toHaveBeenNthCalledWith(2, 9, [4], expect.anything());
    expect(repo.templatesByIds).toHaveBeenCalledWith([1, 2, 3]);
  });

  it('Settings → FAQ Tags: lists with search and order; edit and delete need their permissions', async () => {
    const TAG = { id: 4, name: 'Leave', color: '#3fa37a' };
    repo.findTag.mockResolvedValue(TAG);
    const employee = await signedIn(EMPLOYEE);
    expect((await employee.get('/api/faq/tags?search=lea&order=desc')).status).toBe(200);
    expect(repo.tags).toHaveBeenLastCalledWith({ search: 'lea', order: 'desc' });
    expect((await employee.put('/api/faq/tags/4').send({ name: 'Leaves', color: '#000000' })).status).toBe(403);
    expect((await employee.delete('/api/faq/tags/4')).status).toBe(403);

    const testAgent = await signedIn(items);
    expect((await testAgent.put('/api/faq/tags/4').send({ name: ' ', color: '#000000' })).status).toBe(422);
    expect((await testAgent.put('/api/faq/tags/4').send({ name: 'Leaves', color: 'red' })).status).toBe(422);
    expect((await testAgent.put('/api/faq/tags/4').send({ name: 'Leaves', color: '#112233' })).status).toBe(200);
    expect(repo.updateTag).toHaveBeenCalledWith(4, { name: 'Leaves', color: '#112233' });
    const del = await testAgent.delete('/api/faq/tags/4');
    expect(del.body).toEqual({ deleted: 1, faqs: 2 });
    repo.findTag.mockResolvedValueOnce(undefined);
    expect((await testAgent.delete('/api/faq/tags/99')).status).toBe(404);
  });

  it('reports the FAQs a tag would come off of, for the delete-confirmation dialog', async () => {
    repo.findTag.mockResolvedValue({ id: 4, name: 'Leave', color: '#3fa37a' });
    repo.tagFaqQuestions.mockResolvedValue(['How do I apply for leave?', 'What is the notice period?']);
    const res = await (await signedIn(items)).get('/api/faq/tags/4/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: 'Leave', blocked: [],
      related: [{ key: 'faqs', label: 'FAQs', count: 2, items: [{ label: 'How do I apply for leave?' }, { label: 'What is the notice period?' }] }],
    });
    expect((await (await signedIn(EMPLOYEE)).get('/api/faq/tags/4/usage')).status).toBe(403);
    repo.findTag.mockResolvedValueOnce(undefined);
    expect((await (await signedIn(items)).get('/api/faq/tags/99/usage')).status).toBe(404);
  });
});
