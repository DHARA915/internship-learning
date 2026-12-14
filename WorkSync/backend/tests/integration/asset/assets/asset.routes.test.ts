import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { assetRepository } from '../../../../src/repositories/asset/asset.repository.js';
import { assetCategoryRepository } from '../../../../src/repositories/asset/asset.category.repository.js';
import { assetBatchRepository } from '../../../../src/repositories/asset/asset.batch.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/asset/asset.repository.js', () => ({
  assetRepository: {
    transaction: vi.fn(), list: vi.fn(), findById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), existingSerials: vi.fn(), serialsStartingWith: vi.fn(),
    listItems: vi.fn(), findItem: vi.fn(), allocatedSerials: vi.fn(), handovers: vi.fn(), itemHandovers: vi.fn(), itemCount: vi.fn(), addItem: vi.fn(), updateItem: vi.fn(), removeItem: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/asset/asset.category.repository.js', () => ({ assetCategoryRepository: { findById: vi.fn() } }));
vi.mock('../../../../src/repositories/asset/asset.batch.repository.js', () => ({ assetBatchRepository: { findById: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const assets = vi.mocked(assetRepository);
const categories = vi.mocked(assetCategoryRepository);
const batches = vi.mocked(assetBatchRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'asset.asset.view';
const CREATE = 'asset.asset.create';
const EDIT = 'asset.asset.edit';
const DELETE = 'asset.asset.delete';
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

const LAPTOP = {
  id: 1, name: 'Dell Latitude 5440', serial_start: 'LAP-001', purchase_date: '2026-02-10', cost_per_item: 950, category_id: 1, category_name: 'Laptop', batch_id: 1, batch_number: 'BATCH-2026-01',
  warranty_expiry: '2029-02-10', expired: false, description: null, created_at: '2026-02-10T09:00:00Z', total: 10, allocated: 2, available: 8, status: 'available' as const,
};
const ITEM = { id: 7, asset_id: 1, serial_no: 'LAP-004', status: 'available' as const, created_at: '2026-02-10T09:00:00Z' };
const FORM = { name: 'Dell Latitude 5440', serial_start: 'LAP-001', purchase_date: '2026-02-10', cost_per_item: 950, category_id: 1, batch_id: 1, quantity: 3, warranty_expiry: '2029-02-10', description: '' };

beforeEach(() => {
  vi.clearAllMocks();
  assets.list.mockResolvedValue({ rows: [LAPTOP], total: 1 });
  assets.findById.mockResolvedValue(LAPTOP);
  assets.existingSerials.mockResolvedValue([]);
  assets.transaction.mockImplementation(async (work) => work({} as never));
  assets.create.mockResolvedValue(1);
  assets.allocatedSerials.mockResolvedValue([]);
  assets.handovers.mockResolvedValue(0);
  assets.itemHandovers.mockResolvedValue(0);
  assets.itemCount.mockResolvedValue(10);
  assets.findItem.mockResolvedValue(ITEM);
  assets.serialsStartingWith.mockResolvedValue(['LAP-001', 'LAP-002', 'LAP-010']);
  assets.addItem.mockResolvedValue(8);
  categories.findById.mockResolvedValue({ id: 1, name: 'Laptop', description: null, created_at: '', asset_count: 1 });
  batches.findById.mockResolvedValue({ id: 1, batch_number: 'BATCH-2026-01', description: null, created_at: '', asset_count: 1, item_count: 10 });
});

describe('Assets: who may do what', () => {
  it('a viewer reads the list and the details; without the key the answer is 403', async () => {
    const list = await (await signedIn(VIEW)).get('/api/assets/assets');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ total: 1, page: 1, per_page: 20 });
    const detail = await (await signedIn(VIEW)).get('/api/assets/assets/1');
    expect(detail.body.lifecycle.map((step: { key: string }) => step.key)).toEqual(['purchased', 'items', 'warranty']);
    expect((await (await signedIn('asset.asset_batch.view')).get('/api/assets/assets')).status).toBe(403);
  });

  it('a viewer (HR executive) cannot create, edit, delete or touch items', async () => {
    const agent = await signedIn(VIEW);
    expect((await agent.post('/api/assets/assets').send(FORM)).status).toBe(403);
    expect((await agent.put('/api/assets/assets/1').send(FORM)).status).toBe(403);
    expect((await agent.delete('/api/assets/assets/1')).status).toBe(403);
    expect((await agent.post('/api/assets/assets/1/items/7/duplicate')).status).toBe(403);
    expect((await agent.put('/api/assets/assets/1/items/7').send({ serial_no: 'X', status: 'available' })).status).toBe(403);
    expect((await agent.delete('/api/assets/assets/1/items/7')).status).toBe(403);
    expect(assets.create).not.toHaveBeenCalled();
  });

  it('passes the quick filters and paging to the list', async () => {
    await (await signedIn(VIEW)).get('/api/assets/assets?status=not_available&warranty=expired&category_id=2&search=dell&page=2&per_page=10');
    expect(assets.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'not_available', warranty: 'expired', category_id: 2, search: 'dell', page: 2, per_page: 10 }));
  });
});

describe('Assets: create', () => {
  it('creates the asset and one item per serial of the series, and tells open screens to reload', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(CREATE)).post('/api/assets/assets').send({ ...FORM, name: '  Dell Latitude 5440 ' });
    expect(res.status).toBe(201);
    expect(assets.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Dell Latitude 5440', quantity: 3, description: null }), ['LAP-001', 'LAP-002', 'LAP-003'], 5, expect.anything());
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('a start with no number is numbered from 1', async () => {
    await (await signedIn(CREATE)).post('/api/assets/assets').send({ ...FORM, serial_start: 'MON', quantity: 2 });
    expect(assets.create).toHaveBeenCalledWith(expect.anything(), ['MON1', 'MON2'], 5, expect.anything());
  });

  it('answers every missing or wrong field under its own field', async () => {
    const res = await (await signedIn(CREATE)).post('/api/assets/assets').send({ name: ' ', purchase_date: '2999-01-01', category_id: 0, quantity: 0 });
    expect(res.status).toBe(422);
    expect(res.body.errors).toMatchObject({
      name: 'Enter the asset name', purchase_date: 'The purchase date cannot be in the future', category_id: 'Choose a category', batch_id: 'Choose a batch',
      cost_per_item: 'Enter the cost of one item', serial_start: 'Enter the first serial number', quantity: 'Create at least 1 item',
    });
    expect(assets.create).not.toHaveBeenCalled();
  });

  it('refuses a warranty that ends before the purchase and more items than allowed in one go', async () => {
    const agent = await signedIn(CREATE);
    expect((await agent.post('/api/assets/assets').send({ ...FORM, warranty_expiry: '2026-01-01' })).body.errors.warranty_expiry).toBe('The warranty cannot end before the purchase date');
    expect((await agent.post('/api/assets/assets').send({ ...FORM, quantity: 501 })).body.errors.quantity).toBe('Create at most 500 items at once');
  });

  it('refuses a series that clashes with existing serial numbers, naming the first and which asset has it', async () => {
    assets.existingSerials.mockResolvedValue([{ serial_no: 'LAP-002', asset_name: 'HP ProBook' }, { serial_no: 'LAP-003', asset_name: 'HP ProBook' }]);
    const res = await (await signedIn(CREATE)).post('/api/assets/assets').send(FORM);
    expect(res.status).toBe(422);
    expect(res.body.errors.serial_start).toBe('Serial LAP-002 already exists (HP ProBook), and 1 more. Start the series at a number that is free.');
    expect(assets.create).not.toHaveBeenCalled();
  });

  it('refuses a category or batch that was removed while the form was open', async () => {
    categories.findById.mockResolvedValue(undefined);
    batches.findById.mockResolvedValue(undefined);
    const res = await (await signedIn(CREATE)).post('/api/assets/assets').send(FORM);
    expect(res.body.errors).toEqual({ category_id: 'This category no longer exists. Choose another one.', batch_id: 'This batch no longer exists. Choose another one.' });
  });

  it('the live preview gives the first and last serial and any clash', async () => {
    assets.existingSerials.mockResolvedValue([{ serial_no: 'LAP-002', asset_name: 'HP ProBook' }]);
    const res = await (await signedIn(CREATE)).get('/api/assets/assets/preview?serial_start=LAP-001&quantity=3');
    expect(res.body).toEqual({ first: 'LAP-001', last: 'LAP-003', count: 3, clashes: [{ serial_no: 'LAP-002', asset_name: 'HP ProBook' }] });
    expect((await (await signedIn(CREATE)).get('/api/assets/assets/preview?serial_start=&quantity=3')).body).toEqual({ first: null, last: null, count: 0, clashes: [] });
    expect((await (await signedIn(VIEW)).get('/api/assets/assets/preview?serial_start=LAP')).status).toBe(403);
  });
});

describe('Assets: edit and delete', () => {
  it('edits the asset without touching its serial series or items', async () => {
    const res = await (await signedIn(EDIT)).put('/api/assets/assets/1').send({ ...FORM, name: 'Dell Latitude 5450' });
    expect(res.status).toBe(200);
    expect(assets.update).toHaveBeenCalledWith(1, expect.not.objectContaining({ serial_start: expect.anything(), quantity: expect.anything() }));
  });

  it('answers 404 with a plain message for an asset that was removed meanwhile', async () => {
    assets.findById.mockResolvedValue(undefined);
    const res = await (await signedIn(EDIT)).put('/api/assets/assets/9').send(FORM);
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/no longer exists/);
  });

  it('deletes an asset whose items are all in stock', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    expect((await (await signedIn(DELETE)).delete('/api/assets/assets/1')).status).toBe(200);
    expect(assets.remove).toHaveBeenCalledWith(1);
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('refuses to delete an asset while items are with employees, naming them and what to do', async () => {
    assets.allocatedSerials.mockResolvedValue(['LAP-001', 'LAP-002', 'LAP-003', 'LAP-004']);
    const res = await (await signedIn(DELETE)).delete('/api/assets/assets/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('"Dell Latitude 5440" has 4 items with employees (LAP-001, LAP-002, LAP-003 and 1 more), so it can\'t be deleted. Get them returned first.');
    expect(assets.remove).not.toHaveBeenCalled();
  });
});

describe('Assets: delete-confirmation usage', () => {
  it('reports what deleting an asset would affect: nothing blocking, its items go with it', async () => {
    const res = await (await signedIn(DELETE)).get('/api/assets/assets/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      record_label: 'Dell Latitude 5440',
      blocked: [{ key: 'with_employees', label: 'With Employees', count: 0, items: [] }, { key: 'handovers', label: 'Hand-over History', count: 0 }],
      related: [{ key: 'items', label: 'Items', count: 10 }],
      blocked_hint: 'Get the items with employees returned first, or mark hand-over history items Damaged or Lost instead of deleting the asset.',
    });
  });

  it('names the items that are with employees when the delete would be blocked', async () => {
    assets.allocatedSerials.mockResolvedValue(['LAP-001', 'LAP-002']);
    assets.handovers.mockResolvedValue(3);
    const res = await (await signedIn(DELETE)).get('/api/assets/assets/1/usage');
    expect(res.body.blocked).toEqual([
      { key: 'with_employees', label: 'With Employees', count: 2, items: [{ label: 'LAP-001' }, { label: 'LAP-002' }] },
      { key: 'handovers', label: 'Hand-over History', count: 3 },
    ]);
  });

  it('refuses the usage check without the delete key, and 404s for an asset that no longer exists', async () => {
    expect((await (await signedIn(VIEW)).get('/api/assets/assets/1/usage')).status).toBe(403);
    assets.findById.mockResolvedValue(undefined);
    expect((await (await signedIn(DELETE)).get('/api/assets/assets/9/usage')).status).toBe(404);
  });
});

describe('Assets: items', () => {
  it('lists the items of an asset with the search and status filter', async () => {
    assets.listItems.mockResolvedValue([ITEM]);
    const res = await (await signedIn(VIEW)).get('/api/assets/assets/1/items?search=lap&status=available');
    expect(res.body.data).toEqual([ITEM]);
    expect(assets.listItems).toHaveBeenCalledWith(1, { search: 'lap', status: 'available' });
  });

  it('duplicate adds the next serial of the series, available', async () => {
    const res = await (await signedIn(CREATE)).post('/api/assets/assets/1/items/7/duplicate');
    expect(res.status).toBe(201);
    expect(assets.addItem).toHaveBeenCalledWith(1, 'LAP-011');
  });

  it('edits the serial number and status of an item in stock', async () => {
    const res = await (await signedIn(EDIT)).put('/api/assets/assets/1/items/7').send({ serial_no: ' LAP-104 ', status: 'damaged' });
    expect(res.status).toBe(200);
    expect(assets.updateItem).toHaveBeenCalledWith(7, { serial_no: 'LAP-104', status: 'damaged' });
  });

  it('refuses a serial number another item has, naming the asset, but allows keeping its own', async () => {
    const agent = await signedIn(EDIT);
    assets.existingSerials.mockResolvedValue([{ serial_no: 'MON-001', asset_name: 'Samsung 27"' }]);
    const clash = await agent.put('/api/assets/assets/1/items/7').send({ serial_no: 'MON-001', status: 'available' });
    expect(clash.status).toBe(422);
    expect(clash.body.errors.serial_no).toBe('Serial MON-001 already exists (Samsung 27"). Use a different serial number.');
    assets.existingSerials.mockResolvedValue([{ serial_no: 'LAP-004', asset_name: 'Dell Latitude 5440' }]);
    expect((await agent.put('/api/assets/assets/1/items/7').send({ serial_no: 'lap-004', status: 'available' })).status).toBe(200);
  });

  it('cannot give an item the allocated status by hand', async () => {
    const res = await (await signedIn(EDIT)).put('/api/assets/assets/1/items/7').send({ serial_no: 'LAP-004', status: 'allocated' });
    expect(res.status).toBe(422);
    expect(res.body.errors.status).toBe('Choose available, damaged or lost');
  });

  it('an item with an employee can be neither edited nor deleted, and the message says why', async () => {
    assets.findItem.mockResolvedValue({ ...ITEM, status: 'allocated' });
    const agent = await signedIn(EDIT, DELETE);
    const edit = await agent.put('/api/assets/assets/1/items/7').send({ serial_no: 'LAP-004', status: 'available' });
    expect(edit.status).toBe(409);
    expect(edit.body.message).toBe('LAP-004 is with an employee, so it can\'t be edited. It can be edited after it is returned.');
    const removal = await agent.delete('/api/assets/assets/1/items/7');
    expect(removal.status).toBe(409);
    expect(removal.body.message).toBe('LAP-004 is with an employee, so it can\'t be deleted. Delete it after it is returned.');
    expect(assets.removeItem).not.toHaveBeenCalled();
  });

  it('deletes an item that is in stock', async () => {
    expect((await (await signedIn(DELETE)).delete('/api/assets/assets/1/items/7')).status).toBe(200);
    expect(assets.removeItem).toHaveBeenCalledWith(7);
  });

  it('answers 404 for an item that was removed meanwhile', async () => {
    assets.findItem.mockResolvedValue(undefined);
    const res = await (await signedIn(DELETE)).delete('/api/assets/assets/1/items/7');
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/no longer exists/);
  });
});

describe('Assets: what stays on record', () => {
  it('refuses to delete an asset whose items were handed over, naming it and the alternative', async () => {
    assets.handovers.mockResolvedValue(1);
    const res = await (await signedIn(DELETE)).delete('/api/assets/assets/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/1 hand-over of its items on record/);
    expect(res.body.message).toMatch(/Damaged or Lost/);
    expect(assets.remove).not.toHaveBeenCalled();
  });

  it('deletes an asset none of whose items was ever handed over', async () => {
    expect((await (await signedIn(DELETE)).delete('/api/assets/assets/1')).status).toBe(200);
    expect(assets.remove).toHaveBeenCalledWith(1);
  });

  it('refuses to delete an item that was handed over before, and deletes one that never was', async () => {
    const agent = await signedIn(DELETE);
    assets.itemHandovers.mockResolvedValue(2);
    const refused = await agent.delete('/api/assets/assets/1/items/7');
    expect(refused.status).toBe(409);
    expect(refused.body.message).toMatch(/LAP-004 was handed over 2 times/);
    assets.itemHandovers.mockResolvedValue(0);
    expect((await agent.delete('/api/assets/assets/1/items/7')).status).toBe(200);
  });
});
