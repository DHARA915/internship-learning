import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { assetCategoryRepository } from '../../../../src/repositories/asset/asset.category.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/asset/asset.category.repository.js', () => ({
  assetCategoryRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const categories = vi.mocked(assetCategoryRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'asset.asset_category.view';
const CREATE = 'asset.asset_category.create';
const EDIT = 'asset.asset_category.edit';
const DELETE = 'asset.asset_category.delete';
/** Signs in as someone holding exactly these keys (none given = Super Admin). */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: 7 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

const LAPTOP = { id: 1, name: 'Laptop', description: 'Laptops and notebooks', created_at: '2027-01-05T09:00:00Z', asset_count: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  categories.list.mockResolvedValue([LAPTOP]);
  categories.findById.mockResolvedValue(LAPTOP);
  categories.nameTaken.mockResolvedValue(false);
  categories.create.mockResolvedValue(1);
  categories.usage.mockResolvedValue({ assets: 0, requests: 0 });
});

describe('Asset categories: who may do what', () => {
  it('anyone with the view key reads the list; without it the answer is 403', async () => {
    expect((await (await signedIn(VIEW)).get('/api/assets/categories')).body.data).toEqual([LAPTOP]);
    expect((await (await signedIn()).get('/api/assets/categories')).status).toBe(200);
    expect((await (await signedIn('asset.something.else')).get('/api/assets/categories')).status).toBe(403);
  });

  it('a viewer (HR executive) cannot create, edit or delete', async () => {
    const agent = await signedIn(VIEW);
    expect((await agent.post('/api/assets/categories').send({ name: 'Phone' })).status).toBe(403);
    expect((await agent.put('/api/assets/categories/1').send({ name: 'Phone' })).status).toBe(403);
    expect((await agent.delete('/api/assets/categories/1')).status).toBe(403);
    expect(categories.create).not.toHaveBeenCalled();
    expect(categories.remove).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn(CREATE)).post('/api/assets/categories').send({ name: 'Phone' })).status).toBe(201);
    expect((await (await signedIn(EDIT)).put('/api/assets/categories/1').send({ name: 'Phone' })).status).toBe(200);
    expect((await (await signedIn(DELETE)).delete('/api/assets/categories/1')).status).toBe(200);
  });
});

describe('Asset categories: create, edit and delete', () => {
  it('creates a category with a trimmed name and an empty description saved as null, and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(CREATE)).post('/api/assets/categories').send({ name: '  Mobile Phone  ', description: '   ' });
    expect(res.status).toBe(201);
    expect(categories.create).toHaveBeenCalledWith({ name: 'Mobile Phone', description: null }, 5);
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('needs a name and refuses an over-long one, with the message under the field', async () => {
    const agent = await signedIn(CREATE);
    const empty = await agent.post('/api/assets/categories').send({ name: '  ' });
    expect(empty.status).toBe(422);
    expect(empty.body.errors.name).toBe('Enter the category name');
    expect((await agent.post('/api/assets/categories').send({ name: 'x'.repeat(101) })).body.errors.name).toBe('Use at most 100 characters');
    expect(categories.create).not.toHaveBeenCalled();
  });

  it('refuses a name that already exists (capitals ignored) and says what to do', async () => {
    categories.nameTaken.mockResolvedValue(true);
    const res = await (await signedIn(CREATE)).post('/api/assets/categories').send({ name: 'laptop' });
    expect(res.status).toBe(422);
    expect(res.body.errors.name).toBe('A category named "laptop" already exists. Use another name, or edit the existing one.');
  });

  it('editing keeps its own name allowed and refuses another category\'s name', async () => {
    const agent = await signedIn(EDIT);
    expect((await agent.put('/api/assets/categories/1').send({ name: 'Laptop', description: 'New text' })).status).toBe(200);
    expect(categories.nameTaken).toHaveBeenCalledWith('Laptop', 1);
    expect(categories.update).toHaveBeenCalledWith(1, { name: 'Laptop', description: 'New text' });
    categories.nameTaken.mockResolvedValue(true);
    expect((await agent.put('/api/assets/categories/1').send({ name: 'Monitor' })).status).toBe(422);
  });

  it('answers 404 with a plain message for a category that was removed meanwhile', async () => {
    categories.findById.mockResolvedValue(undefined);
    const res = await (await signedIn(EDIT)).put('/api/assets/categories/9').send({ name: 'Phone' });
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/no longer exists/);
    expect((await (await signedIn(DELETE)).delete('/api/assets/categories/9')).status).toBe(404);
  });

  it('deletes a category and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(DELETE)).delete('/api/assets/categories/1');
    expect(res.status).toBe(200);
    expect(categories.remove).toHaveBeenCalledWith(1);
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('refuses to delete a category that assets use, naming how many and what to do instead', async () => {
    categories.usage.mockResolvedValue({ assets: 3, requests: 0 });
    const res = await (await signedIn(DELETE)).delete('/api/assets/categories/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('"Laptop" is already in use (3 assets), so it can\'t be deleted. Move its assets to another category first (edit the asset and choose a different category).');
    expect(categories.remove).not.toHaveBeenCalled();
  });

  it('also refuses a category that only has requests, saying they stay on record', async () => {
    categories.usage.mockResolvedValue({ assets: 0, requests: 2 });
    const res = await (await signedIn(DELETE)).delete('/api/assets/categories/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('"Laptop" is already in use (2 asset requests), so it can\'t be deleted. Requests stay on record.');
  });

  it('lists by search text and order', async () => {
    await (await signedIn(VIEW)).get('/api/assets/categories?search=lap&order=desc');
    expect(categories.list).toHaveBeenCalledWith({ search: 'lap', order: 'desc' });
  });
});
