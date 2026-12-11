import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { assetBatchRepository } from '../../../../src/repositories/asset/asset.batch.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/asset/asset.batch.repository.js', () => ({
  assetBatchRepository: { list: vi.fn(), findById: vi.fn(), numberTaken: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), usage: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const batches = vi.mocked(assetBatchRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'asset.asset_batch.view';
const CREATE = 'asset.asset_batch.create';
const EDIT = 'asset.asset_batch.edit';
const DELETE = 'asset.asset_batch.delete';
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

const JANUARY = { id: 1, batch_number: 'BATCH-2026-01', description: 'January 2026 laptop purchase', created_at: '2027-01-05T09:00:00Z', asset_count: 0, item_count: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  batches.list.mockResolvedValue([JANUARY]);
  batches.findById.mockResolvedValue(JANUARY);
  batches.numberTaken.mockResolvedValue(false);
  batches.create.mockResolvedValue(1);
  batches.usage.mockResolvedValue(0);
});

describe('Asset batches: who may do what', () => {
  it('anyone with the view key reads the list; without it the answer is 403', async () => {
    expect((await (await signedIn(VIEW)).get('/api/assets/batches')).body.data).toEqual([JANUARY]);
    expect((await (await signedIn()).get('/api/assets/batches')).status).toBe(200);
    expect((await (await signedIn('asset.asset_category.view')).get('/api/assets/batches')).status).toBe(403);
  });

  it('a viewer (HR executive) cannot create, edit or delete', async () => {
    const agent = await signedIn(VIEW);
    expect((await agent.post('/api/assets/batches').send({ batch_number: 'B-1' })).status).toBe(403);
    expect((await agent.put('/api/assets/batches/1').send({ batch_number: 'B-1' })).status).toBe(403);
    expect((await agent.delete('/api/assets/batches/1')).status).toBe(403);
    expect(batches.create).not.toHaveBeenCalled();
    expect(batches.remove).not.toHaveBeenCalled();
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn(CREATE)).post('/api/assets/batches').send({ batch_number: 'B-1' })).status).toBe(201);
    expect((await (await signedIn(EDIT)).put('/api/assets/batches/1').send({ batch_number: 'B-1' })).status).toBe(200);
    expect((await (await signedIn(DELETE)).delete('/api/assets/batches/1')).status).toBe(200);
  });
});

describe('Asset batches: create, edit and delete', () => {
  it('creates a batch with a trimmed number and an empty description saved as null, and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(CREATE)).post('/api/assets/batches').send({ batch_number: '  BATCH-2026-04  ', description: '   ' });
    expect(res.status).toBe(201);
    expect(batches.create).toHaveBeenCalledWith({ batch_number: 'BATCH-2026-04', description: null }, 5);
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('needs a batch number and refuses an over-long one, with the message under the field', async () => {
    const agent = await signedIn(CREATE);
    const empty = await agent.post('/api/assets/batches').send({ batch_number: '  ' });
    expect(empty.status).toBe(422);
    expect(empty.body.errors.batch_number).toBe('Enter the batch number');
    expect((await agent.post('/api/assets/batches').send({ batch_number: 'x'.repeat(51) })).body.errors.batch_number).toBe('Use at most 50 characters');
    expect(batches.create).not.toHaveBeenCalled();
  });

  it('refuses a batch number that already exists (capitals ignored) and says what to do', async () => {
    batches.numberTaken.mockResolvedValue(true);
    const res = await (await signedIn(CREATE)).post('/api/assets/batches').send({ batch_number: 'batch-2026-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.batch_number).toBe('Batch "batch-2026-01" already exists. Use another batch number, or edit the existing batch.');
  });

  it('editing keeps its own number allowed and refuses another batch\'s number', async () => {
    const agent = await signedIn(EDIT);
    expect((await agent.put('/api/assets/batches/1').send({ batch_number: 'BATCH-2026-01', description: 'New text' })).status).toBe(200);
    expect(batches.numberTaken).toHaveBeenCalledWith('BATCH-2026-01', 1);
    expect(batches.update).toHaveBeenCalledWith(1, { batch_number: 'BATCH-2026-01', description: 'New text' });
    batches.numberTaken.mockResolvedValue(true);
    expect((await agent.put('/api/assets/batches/1').send({ batch_number: 'BATCH-2026-02' })).status).toBe(422);
  });

  it('answers 404 with a plain message for a batch that was removed meanwhile', async () => {
    batches.findById.mockResolvedValue(undefined);
    const res = await (await signedIn(EDIT)).put('/api/assets/batches/9').send({ batch_number: 'B-9' });
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/no longer exists/);
    expect((await (await signedIn(DELETE)).delete('/api/assets/batches/9')).status).toBe(404);
  });

  it('deletes a batch and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(DELETE)).delete('/api/assets/batches/1');
    expect(res.status).toBe(200);
    expect(batches.remove).toHaveBeenCalledWith(1);
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('refuses to delete a batch that assets use, naming the assets and items and what to do instead', async () => {
    batches.usage.mockResolvedValue(2);
    batches.findById.mockResolvedValue({ ...JANUARY, asset_count: 2, item_count: 12 });
    const res = await (await signedIn(DELETE)).delete('/api/assets/batches/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Batch "BATCH-2026-01" is already in use (2 assets, 12 items), so it can\'t be deleted. Move those assets to another batch first (edit the asset and choose a different batch).');
    expect(batches.remove).not.toHaveBeenCalled();
  });

  it('lists by search text and order', async () => {
    await (await signedIn(VIEW)).get('/api/assets/batches?search=2026&order=desc');
    expect(batches.list).toHaveBeenCalledWith({ search: '2026', order: 'desc' });
  });
});
