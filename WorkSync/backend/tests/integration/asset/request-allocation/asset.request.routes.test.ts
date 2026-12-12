import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { assetRequestRepository } from '../../../../src/repositories/asset/asset.request.repository.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/asset/asset.request.repository.js', () => ({
  assetRequestRepository: {
    transaction: vi.fn(), listMine: vi.fn(), findRequest: vi.fn(), askableCategories: vi.fn(), availableCount: vi.fn(), hasOpenRequest: vi.fn(), createRequest: vi.fn(),
    changeRequest: vi.fn(), deleteRequest: vi.fn(), changeReturn: vi.fn(), deleteReturn: vi.fn(), listRequests: vi.fn(), availableItems: vi.fn(), assetChoices: vi.fn(),
    lockRequest: vi.fn(), lockItem: vi.fn(), setItemStatus: vi.fn(), createAllocation: vi.fn(), decideRequest: vi.fn(), findReturn: vi.fn(), listReturns: vi.fn(),
    openAllocation: vi.fn(), hasOpenReturn: vi.fn(), createReturn: vi.fn(), lockReturn: vi.fn(), decideReturn: vi.fn(), closeAllocation: vi.fn(), imageOwner: vi.fn(),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(assetRequestRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
/** The role the next login holds (a test changes it to put the viewer on the HR ladder). */
let viewerRole = ROLE;
const MY = { view: 'asset.my_asset.view', create: 'asset.my_asset.create', edit: 'asset.my_asset.edit', delete: 'asset.my_asset.delete' };
const REQ = { view: 'asset.asset_request.view', approve: 'asset.asset_request.approve' };
const RET = { view: 'asset.return_request.view', approve: 'asset.return_request.approve' };
/** Signs in as employee 3 holding exactly these keys; none given = Super Admin (no employee record). */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'olivia', employee_id: keys.length ? 3 : null });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [viewerRole], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'olivia', password: 'admin' });
  return agent;
}

const PERSON = { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null };
const BASE = {
  id: 50, employee_id: 3, employee: { ...PERSON, id: 3 }, category_id: 1, category_name: 'Laptop', available: 4, description: 'Slow laptop', status: 'requested' as const,
  decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2026-12-01T00:00:00Z', allocation: null, return: null,
};
const ALLOCATION = { id: 8, serial_no: 'LAP-001', asset_name: 'Dell Latitude 5440', assigned_at: '2026-12-02', image_url: null, returned_at: null };
const RETURN = { id: 6, return_condition: 'healthy' as const, return_date: '2026-12-05', note: null, image_url: null, status: 'requested' as const, decision_reason: null, decided_by_name: null, decided_at: null, created_at: '2026-12-05T00:00:00Z' };
const HELD = { ...BASE, status: 'approved' as const, allocation: ALLOCATION };
const THEIRS = { ...BASE, id: 51, employee_id: 9, employee: PERSON };
const RETURN_ROW = {
  id: 6, allocation_id: 8, employee_id: 9, employee: PERSON, asset_name: 'Dell Latitude 5440', serial_no: 'LAP-001', assigned_at: '2026-12-02', return_condition: 'minor' as const,
  return_date: '2026-12-05', note: null, image_url: null, status: 'requested' as const, decision_reason: null, decided_by_name: null, decided_at: null, created_at: '2026-12-05T00:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  viewerRole = ROLE;
  repo.transaction.mockImplementation(async (work) => work({} as never));
  repo.findRequest.mockResolvedValue(BASE);
  repo.askableCategories.mockResolvedValue([{ id: 1, name: 'Laptop', available: 4 }]);
  repo.hasOpenRequest.mockResolvedValue(false);
  repo.createRequest.mockResolvedValue(50);
  repo.lockRequest.mockResolvedValue({ id: 50, employee_id: 9, category_id: 1, status: 'requested' });
  repo.lockItem.mockResolvedValue({ id: 20, asset_id: 1, serial_no: 'LAP-002', status: 'available' });
  repo.listMine.mockResolvedValue({ rows: [BASE], total: 1 });
  repo.listRequests.mockResolvedValue({ rows: [THEIRS], total: 1 });
  repo.listReturns.mockResolvedValue({ rows: [RETURN_ROW], total: 1 });
  repo.findReturn.mockResolvedValue(RETURN_ROW);
  repo.openAllocation.mockResolvedValue({ id: 8, employee_id: 3, assigned_at: '2026-12-02', item_id: 20 });
  repo.hasOpenReturn.mockResolvedValue(false);
  repo.createReturn.mockResolvedValue(6);
  repo.lockReturn.mockResolvedValue({ id: 6, allocation_id: 8, employee_id: 9, item_id: 20, return_condition: 'minor', status: 'requested', assigned_at: '2026-12-02', image_url: null });
});

describe('My Assets: who may do what', () => {
  it('refuses a login without the permission', async () => {
    expect((await (await signedIn(REQ.view)).get('/api/assets/my-assets')).status).toBe(403);
    expect((await (await signedIn(MY.view)).post('/api/assets/my-assets').send({ category_id: 1, description: 'x' })).status).toBe(403);
  });

  it('lists the own requests and offers edit and delete only while waiting', async () => {
    repo.listMine.mockResolvedValue({ rows: [BASE, HELD, { ...HELD, id: 52, return: RETURN }, { ...HELD, id: 53, status: 'approved' as const, return: { ...RETURN, status: 'rejected' as const } }], total: 4 });
    const res = await (await signedIn(...Object.values(MY))).get('/api/assets/my-assets');
    expect(res.status).toBe(200);
    const [waiting, held, returning, rejectedReturn] = res.body.data;
    expect(waiting.can).toEqual({ edit: true, delete: true, return: false, edit_return: false, delete_return: false });
    expect(held.can).toEqual({ edit: false, delete: false, return: true, edit_return: false, delete_return: false });
    expect(returning.can).toEqual({ edit: false, delete: false, return: false, edit_return: true, delete_return: true });
    expect(rejectedReturn.can.return).toBe(true);
    expect(waiting.employee).toBeUndefined();
  });

  it("never shows another person's request", async () => {
    repo.findRequest.mockResolvedValue(THEIRS);
    expect((await (await signedIn(...Object.values(MY))).get('/api/assets/my-assets/51')).status).toBe(404);
    expect((await (await signedIn(...Object.values(MY))).delete('/api/assets/my-assets/51')).status).toBe(404);
  });
});

describe('My Assets: ask, change, withdraw', () => {
  it('asks for an asset that has an available unit and publishes a live event', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(...Object.values(MY))).post('/api/assets/my-assets').send({ category_id: 1, description: 'Slow laptop' });
    expect(res.status).toBe(201);
    expect(repo.createRequest).toHaveBeenCalledWith(3, 1, 'Slow laptop');
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('says why it cannot ask: nothing available, a duplicate, an empty reason', async () => {
    const agent = await signedIn(...Object.values(MY));
    repo.askableCategories.mockResolvedValue([]);
    const none = await agent.post('/api/assets/my-assets').send({ category_id: 1, description: 'x' });
    expect(none.status).toBe(422);
    expect(none.body.errors.category_id).toMatch(/No item of this category/i);
    repo.askableCategories.mockResolvedValue([{ id: 1, name: 'Laptop', available: 1 }]);
    repo.hasOpenRequest.mockResolvedValue(true);
    expect((await agent.post('/api/assets/my-assets').send({ category_id: 1, description: 'x' })).body.errors.category_id).toMatch(/already have a waiting request/i);
    repo.hasOpenRequest.mockResolvedValue(false);
    expect((await agent.post('/api/assets/my-assets').send({ category_id: 1, description: '  ' })).status).toBe(422);
  });

  it('changes and deletes a waiting request', async () => {
    const agent = await signedIn(...Object.values(MY));
    expect((await agent.put('/api/assets/my-assets/50').send({ category_id: 1, description: 'New reason' })).status).toBe(200);
    expect(repo.changeRequest).toHaveBeenCalled();
    expect((await agent.delete('/api/assets/my-assets/50')).status).toBe(200);
    expect(repo.deleteRequest).toHaveBeenCalled();
  });

  it('refuses to change or delete a decided request (decisions are final)', async () => {
    const agent = await signedIn(...Object.values(MY));
    repo.findRequest.mockResolvedValue(HELD);
    expect((await agent.put('/api/assets/my-assets/50').send({ category_id: 1, description: 'x' })).status).toBe(409);
    expect((await agent.delete('/api/assets/my-assets/50')).status).toBe(409);
    repo.findRequest.mockResolvedValue({ ...BASE, status: 'rejected' as const });
    expect((await agent.delete('/api/assets/my-assets/50')).status).toBe(409);
    expect(repo.deleteRequest).not.toHaveBeenCalled();
  });

  it('refuses when the status changed under the lock', async () => {
    repo.lockRequest.mockResolvedValue({ id: 50, employee_id: 3, category_id: 1, status: 'approved' });
    const agent = await signedIn(...Object.values(MY));
    expect((await agent.put('/api/assets/my-assets/50').send({ category_id: 1, description: 'x' })).status).toBe(409);
    expect((await agent.delete('/api/assets/my-assets/50')).status).toBe(409);
  });
});

describe('My Assets: returns', () => {
  const FORM = { return_condition: 'healthy', return_date: '2026-12-05', note: '' };
  const send = (agent: Awaited<ReturnType<typeof signedIn>>, method: 'post' | 'put', body: unknown) => agent[method]('/api/assets/my-assets/50/return').field('data', JSON.stringify(body));

  it('returns the unit it holds', async () => {
    repo.findRequest.mockResolvedValue(HELD);
    const res = await send(await signedIn(...Object.values(MY)), 'post', FORM);
    expect(res.status).toBe(201);
    expect(repo.createReturn).toHaveBeenCalledWith(expect.objectContaining({ allocation_id: 8, return_condition: 'healthy' }));
  });

  it('refuses a return when nothing is held, one is waiting, the date is wrong or the condition is missing', async () => {
    const agent = await signedIn(...Object.values(MY));
    expect((await send(agent, 'post', FORM)).status).toBe(409);
    repo.findRequest.mockResolvedValue(HELD);
    repo.hasOpenReturn.mockResolvedValue(true);
    expect((await send(agent, 'post', FORM)).status).toBe(409);
    repo.hasOpenReturn.mockResolvedValue(false);
    expect((await send(agent, 'post', { ...FORM, return_date: '2026-12-01' })).body.errors.return_date).toMatch(/before the day it was given/);
    expect((await send(agent, 'post', { ...FORM, return_date: '2999-01-01' })).status).toBe(422);
    expect((await send(agent, 'post', { ...FORM, return_condition: '' })).status).toBe(422);
  });

  it('changes and deletes a return only while HR has not decided it', async () => {
    const agent = await signedIn(...Object.values(MY));
    repo.findRequest.mockResolvedValue({ ...HELD, return: RETURN });
    expect((await send(agent, 'put', { ...FORM, return_condition: 'major' })).status).toBe(200);
    expect(repo.changeReturn).toHaveBeenCalled();
    expect((await agent.delete('/api/assets/my-assets/50/return')).status).toBe(200);
    repo.findRequest.mockResolvedValue({ ...HELD, return: { ...RETURN, status: 'approved' as const } });
    expect((await send(agent, 'put', FORM)).status).toBe(409);
    expect((await agent.delete('/api/assets/my-assets/50/return')).status).toBe(409);
  });
});

describe('Asset Requests: approve and reject', () => {
  const approve = (agent: Awaited<ReturnType<typeof signedIn>>, body: unknown, id = 51) => agent.post(`/api/assets/requests/${id}/approve`).field('data', JSON.stringify(body));

  it('HR executive only looks; employee has no access', async () => {
    expect((await (await signedIn(...Object.values(MY))).get('/api/assets/requests')).status).toBe(403);
    const exec = await signedIn(REQ.view);
    const list = await exec.get('/api/assets/requests');
    expect(list.status).toBe(200);
    expect(list.body.data[0].can).toEqual({ approve: false, reject: false });
    expect((await approve(exec, { asset_id: 1, asset_item_id: 20 })).status).toBe(403);
    expect((await exec.post('/api/assets/requests/51/reject').send({ reason: 'No' })).status).toBe(403);
  });

  it("leaves out the viewer's own requests, except for the Super Admin", async () => {
    await (await signedIn(REQ.view, REQ.approve)).get('/api/assets/requests');
    expect(repo.listRequests).toHaveBeenLastCalledWith(expect.anything(), 3);
    await (await signedIn()).get('/api/assets/requests');
    expect(repo.listRequests).toHaveBeenLastCalledWith(expect.anything(), null);
  });

  it('gives a unit: confirms the request, marks the unit allocated and publishes live', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    repo.findRequest.mockResolvedValue(THEIRS);
    const res = await approve(await signedIn(REQ.view, REQ.approve), { asset_id: 1, asset_item_id: 20 });
    expect(res.status).toBe(200);
    expect(repo.createAllocation).toHaveBeenCalledWith(expect.objectContaining({ request_id: 51, asset_item_id: 20, employee_id: 9 }), expect.anything());
    expect(repo.setItemStatus).toHaveBeenCalledWith(20, 'allocated', expect.anything());
    expect(repo.decideRequest).toHaveBeenCalledWith(51, 'approved', 5, null, expect.anything());
    expect(publish).toHaveBeenCalledWith('assets');
  });

  it('refuses a unit that is gone, of another asset, a decided request, or one decided under the lock', async () => {
    const agent = await signedIn(REQ.view, REQ.approve);
    repo.findRequest.mockResolvedValue(THEIRS);
    repo.lockItem.mockResolvedValue({ id: 20, asset_id: 1, serial_no: 'LAP-002', status: 'allocated' });
    const taken = await approve(agent, { asset_id: 1, asset_item_id: 20 });
    expect(taken.status).toBe(409);
    expect(taken.body.message).toMatch(/LAP-002 is no longer available/);
    repo.lockItem.mockResolvedValue({ id: 20, asset_id: 2, serial_no: 'MON-001', status: 'available' });
    expect((await approve(agent, { asset_id: 1, asset_item_id: 20 })).body.errors.asset_item_id).toMatch(/does not belong/);
    expect((await approve(agent, { asset_id: 1 })).status).toBe(422);
    repo.lockItem.mockResolvedValue({ id: 20, asset_id: 1, serial_no: 'LAP-002', status: 'available' });
    repo.lockRequest.mockResolvedValue({ id: 51, employee_id: 9, category_id: 1, status: 'approved' });
    expect((await approve(agent, { asset_id: 1, asset_item_id: 20 })).status).toBe(409);
    repo.findRequest.mockResolvedValue({ ...THEIRS, status: 'rejected' as const });
    expect((await approve(agent, { asset_id: 1, asset_item_id: 20 })).status).toBe(409);
    expect(repo.createAllocation).not.toHaveBeenCalled();
  });

  it('rejects with a reason, and refuses without one', async () => {
    const agent = await signedIn(REQ.view, REQ.approve);
    repo.findRequest.mockResolvedValue(THEIRS);
    expect((await agent.post('/api/assets/requests/51/reject').send({})).status).toBe(422);
    expect((await agent.post('/api/assets/requests/51/reject').send({ reason: 'Out of budget' })).status).toBe(200);
    expect(repo.decideRequest).toHaveBeenCalledWith(51, 'rejected', 5, 'Out of budget', expect.anything());
  });

  it('refuses deciding your own request', async () => {
    repo.findRequest.mockResolvedValue(BASE);
    const agent = await signedIn(REQ.view, REQ.approve);
    expect((await approve(agent, { asset_id: 1, asset_item_id: 20 }, 50)).status).toBe(403);
    expect((await agent.post('/api/assets/requests/50/reject').send({ reason: 'x' })).status).toBe(403);
  });
});

describe('Return Requests: accept and reject', () => {
  it('HR executive only looks; employee has no access', async () => {
    expect((await (await signedIn(...Object.values(MY))).get('/api/assets/returns')).status).toBe(403);
    const exec = await signedIn(RET.view);
    expect((await exec.get('/api/assets/returns')).body.data[0].can).toEqual({ approve: false, reject: false });
    expect((await exec.post('/api/assets/returns/6/approve')).status).toBe(403);
  });

  it.each([
    ['healthy', 'available'], ['minor', 'available'], ['major', 'damaged'], ['lost', 'lost'],
  ] as const)('accepting a %s return makes the unit %s and closes the hand-over', async (condition, itemStatus) => {
    repo.lockReturn.mockResolvedValue({ id: 6, allocation_id: 8, employee_id: 9, item_id: 20, return_condition: condition, status: 'requested', assigned_at: '2026-12-02', image_url: null });
    const res = await (await signedIn(RET.view, RET.approve)).post('/api/assets/returns/6/approve');
    expect(res.status).toBe(200);
    expect(repo.setItemStatus).toHaveBeenCalledWith(20, itemStatus, expect.anything());
    expect(repo.closeAllocation).toHaveBeenCalledWith(8, '2026-12-05', expect.anything());
    expect(repo.decideReturn).toHaveBeenCalledWith(6, 'approved', 5, null, expect.anything());
  });

  it('rejects with a reason and leaves the unit with the employee', async () => {
    const agent = await signedIn(RET.view, RET.approve);
    expect((await agent.post('/api/assets/returns/6/reject').send({ reason: '' })).status).toBe(422);
    expect((await agent.post('/api/assets/returns/6/reject').send({ reason: 'Not the same unit' })).status).toBe(200);
    expect(repo.setItemStatus).not.toHaveBeenCalled();
    expect(repo.closeAllocation).not.toHaveBeenCalled();
  });

  it('refuses a decided return, one decided under the lock, and your own', async () => {
    const agent = await signedIn(RET.view, RET.approve);
    repo.findReturn.mockResolvedValue({ ...RETURN_ROW, status: 'approved' as const });
    expect((await agent.post('/api/assets/returns/6/approve')).status).toBe(409);
    repo.findReturn.mockResolvedValue(RETURN_ROW);
    repo.lockReturn.mockResolvedValue({ id: 6, allocation_id: 8, employee_id: 9, item_id: 20, return_condition: 'minor', status: 'rejected', assigned_at: '2026-12-02', image_url: null });
    expect((await agent.post('/api/assets/returns/6/approve')).status).toBe(409);
    repo.findReturn.mockResolvedValue({ ...RETURN_ROW, employee_id: 3, employee: { ...PERSON, id: 3 } });
    expect((await agent.post('/api/assets/returns/6/reject').send({ reason: 'x' })).status).toBe(403);
  });
});

describe('Hand-over and return photos', () => {
  it('serves a photo to its employee and to HR, and refuses everyone else', async () => {
    repo.imageOwner.mockResolvedValue(3);
    expect((await (await signedIn(MY.view)).get('/uploads/asset-images/a.png')).status).not.toBe(403);
    repo.imageOwner.mockResolvedValue(9);
    expect((await (await signedIn(MY.view)).get('/uploads/asset-images/a.png')).status).toBe(403);
    expect((await (await signedIn(REQ.view)).get('/uploads/asset-images/a.png')).status).not.toBe(403);
  });
});

describe('The HR ladder applies to asset decisions', () => {
  const HR_EXECUTIVE_RANK = 2;
  const ABOVE = { ...THEIRS, id: 61, employee_id: 77, employee: { ...PERSON, id: 77, name: 'Priya Rao' } };
  const HR_EXECUTIVE_ROLE = { id: 2, key: 'hr_executive', name: 'HR Executive', grants_all: false };
  const rankOnly = (ranked: Record<number, number>) => access.ranksOf.mockImplementation(async (ids) => new Map(ids.filter((id) => id in ranked).map((id) => [id, ranked[id]!])));

  it('an HR executive cannot decide the request or the return of another HR executive (403 naming them)', async () => {
    viewerRole = HR_EXECUTIVE_ROLE;
    rankOnly({ 77: HR_EXECUTIVE_RANK });
    repo.findRequest.mockResolvedValue(ABOVE);
    repo.findReturn.mockResolvedValue({ ...RETURN_ROW, employee_id: 77, employee: ABOVE.employee });
    const agent = await signedIn(REQ.view, REQ.approve, RET.view, RET.approve);
    const approved = await agent.post('/api/assets/requests/61/approve').field('data', JSON.stringify({ asset_id: 1, asset_item_id: 20 }));
    expect(approved.status).toBe(403);
    expect((await agent.post('/api/assets/requests/61/reject').send({ reason: 'No' })).status).toBe(403);
    expect((await agent.post('/api/assets/returns/6/approve')).status).toBe(403);
    expect(repo.createAllocation).not.toHaveBeenCalled();
    expect(repo.decideRequest).not.toHaveBeenCalled();
  });

  it('the list offers no decision buttons for that row, but does for an ordinary employee', async () => {
    viewerRole = HR_EXECUTIVE_ROLE;
    rankOnly({ 77: HR_EXECUTIVE_RANK });
    repo.listRequests.mockResolvedValue({ rows: [ABOVE, THEIRS], total: 2 });
    const res = await (await signedIn(REQ.view, REQ.approve)).get('/api/assets/requests');
    expect(res.body.data[0].can).toEqual({ approve: false, reject: false });
    expect(res.body.data[1].can).toEqual({ approve: true, reject: true });
  });

  it('the Super Admin may decide an HR executive\'s request', async () => {
    rankOnly({ 77: HR_EXECUTIVE_RANK });
    repo.findRequest.mockResolvedValue(ABOVE);
    repo.lockRequest.mockResolvedValue({ id: 61, employee_id: 77, category_id: 1, status: 'requested' });
    expect((await (await signedIn()).post('/api/assets/requests/61/reject').send({ reason: 'Out of stock' })).status).toBe(200);
  });
});
