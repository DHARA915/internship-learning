import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { userRepository } from '../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../src/repositories/access/access.repository.js';
import { leaveRequestRepository } from '../../../src/repositories/leave/leave.request.repository.js';
import { leaveTypeRepository } from '../../../src/repositories/leave/leave.leaveType.repository.js';
import { adminUser } from '../../fixtures/users.js';

vi.mock('../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../src/repositories/access/access.repository.js', async () => (await import('../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../src/repositories/leave/leave.request.repository.js', () => ({
  connection: {},
  leaveRequestRepository: {
    transaction: vi.fn(), listInScope: vi.fn(), onLeaveToo: vi.fn(), findById: vi.fn(), lockBalance: vi.fn(), balanceOf: vi.fn(), lockStatus: vi.fn(), waitingDays: vi.fn(),
    update: vi.fn(), deduct: vi.fn(), refund: vi.fn(), attachmentOwner: vi.fn(),
  },
}));
vi.mock('../../../src/repositories/leave/leave.leaveType.repository.js', () => ({ leaveTypeRepository: { findById: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(leaveRequestRepository);
const types = vi.mocked(leaveTypeRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const VIEW = 'leave.leave_request.view';
const APPROVE = 'leave.leave_request.approve';
const EDIT = 'leave.leave_request.edit';
/** Signs in as employee 3 holding these keys (all employees in reach); none given = Super Admin, who has no employee record. */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'manager', employee_id: keys.length ? 3 : null });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'manager', password: 'admin' });
  return agent;
}

const TYPE = { id: 2, name: 'Annual Leave', total_days: 20, is_active: true };
const ROW = {
  id: 50, employee_id: 9, employee_name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, leave_type_id: 2, leave_type_name: 'Annual Leave', payment: 'paid' as const,
  start_date: '2027-03-01', end_date: '2027-03-02', start_breakdown: 'full' as const, end_breakdown: 'full' as const, days: 2, description: 'Family trip', attachment_url: null, attachment_name: null,
  status: 'requested' as const, decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2026-12-01T00:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.transaction.mockImplementation(async (work) => work({} as never));
  repo.findById.mockResolvedValue(ROW);
  repo.lockStatus.mockResolvedValue('requested');
  repo.lockBalance.mockResolvedValue({ id: 1, total_days: 20, used_days: 2 });
  repo.balanceOf.mockResolvedValue({ id: 1, total_days: 20, used_days: 2 });
  repo.waitingDays.mockResolvedValue(0);
  repo.onLeaveToo.mockResolvedValue([]);
  repo.listInScope.mockResolvedValue({ rows: [ROW], total: 1 });
  types.findById.mockResolvedValue(TYPE as never);
});

describe('Leave Requests: list and detail', () => {
  it('lists the requests in scope with what the approver may do', async () => {
    const res = await (await signedIn(VIEW, APPROVE)).get('/api/leave/requests');
    expect(res.status).toBe(200);
    expect(res.body.data[0].can).toEqual({ approve: true, reject: true, cancel: false });
    expect(repo.listInScope).toHaveBeenCalledWith(expect.objectContaining({ page: 1, per_page: 20 }), expect.anything(), 3);
  });

  it('refuses a user without the view permission', async () => {
    expect((await (await signedIn('leave.my_leave_request.view')).get('/api/leave/requests')).status).toBe(403);
  });

  it('shows the balance and who else is off', async () => {
    repo.onLeaveToo.mockResolvedValue(['Sam Lee']);
    repo.waitingDays.mockResolvedValue(3);
    const res = await (await signedIn(VIEW)).get('/api/leave/requests/50');
    expect(res.status).toBe(200);
    expect(res.body.balance).toEqual({ total_days: 20, used_days: 2, available_days: 18, waiting_days: 3 });
    expect(res.body.on_leave_too).toEqual(['Sam Lee']);
    expect(res.body.can).toEqual({ approve: false, reject: false, cancel: false });
  });

  it('hides a manager’s own request (it is in My Leave Requests)', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 3 });
    expect((await (await signedIn(VIEW)).get('/api/leave/requests/50')).status).toBe(404);
  });

  it('answers 404 for a request that does not exist', async () => {
    repo.findById.mockResolvedValue(undefined);
    expect((await (await signedIn(VIEW)).get('/api/leave/requests/99')).status).toBe(404);
  });
});

describe('Leave Requests: approve', () => {
  it('spends the days and marks the request approved', async () => {
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({ reason: 'Enjoy' });
    expect(res.status).toBe(200);
    expect(repo.deduct).toHaveBeenCalledWith(expect.objectContaining({ id: 50, days: 2 }), 5, expect.anything());
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'approved', decided_by: 5, decision_reason: 'Enjoy' }), expect.anything());
  });

  it('refuses when the balance no longer covers the days', async () => {
    repo.lockBalance.mockResolvedValue({ id: 1, total_days: 20, used_days: 19 });
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({});
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/only 1 day left/);
    expect(repo.deduct).not.toHaveBeenCalled();
  });

  it('refuses a request that was already decided', async () => {
    repo.lockStatus.mockResolvedValue('approved');
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({})).status).toBe(409);
    expect(repo.deduct).not.toHaveBeenCalled();
  });

  it('does not touch the balance of a type that has none', async () => {
    types.findById.mockResolvedValue({ ...TYPE, total_days: 0 } as never);
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({})).status).toBe(200);
    expect(repo.lockBalance).not.toHaveBeenCalled();
  });

  it('refuses without the approve permission', async () => {
    expect((await (await signedIn(VIEW)).post('/api/leave/requests/50/approve').send({})).status).toBe(403);
  });

  it('never lets a manager approve their own leave', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 3 });
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({})).status).toBe(404);
  });
});

describe('Leave Requests: reject', () => {
  it('needs a reason', async () => {
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({});
    expect(res.status).toBe(422);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects without touching the balance', async () => {
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({ reason: 'Busy week' });
    expect(res.status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'rejected', decision_reason: 'Busy week' }), expect.anything());
    expect(repo.deduct).not.toHaveBeenCalled();
    expect(repo.refund).not.toHaveBeenCalled();
  });

  it('refuses a request that was already decided', async () => {
    repo.lockStatus.mockResolvedValue('rejected');
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({ reason: 'x' })).status).toBe(409);
  });
});

describe('Leave Requests: HR cancel', () => {
  it('gives the days of approved leave back', async () => {
    repo.lockStatus.mockResolvedValue('approved');
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' });
    const res = await (await signedIn(VIEW, EDIT)).post('/api/leave/requests/50/cancel').send({ reason: 'Project need' });
    expect(res.status).toBe(200);
    expect(repo.refund).toHaveBeenCalledWith(expect.objectContaining({ id: 50, days: 2 }), 5, expect.anything());
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'cancelled' }), expect.anything());
  });

  it('only cancels approved leave', async () => {
    expect((await (await signedIn(VIEW, EDIT)).post('/api/leave/requests/50/cancel').send({})).status).toBe(409);
    expect(repo.refund).not.toHaveBeenCalled();
  });

  it('needs the edit permission', async () => {
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/cancel').send({})).status).toBe(403);
  });
});

describe('Leave Requests: bulk', () => {
  it('decides each request on its own and reports the ones it skipped', async () => {
    repo.findById.mockImplementation(async (id) => (id === 404 ? undefined : { ...ROW, id }));
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/bulk-approve').send({ ids: [50, 404, 51] });
    expect(res.status).toBe(200);
    expect(res.body.done).toBe(2);
    expect(res.body.skipped).toEqual([{ id: 404, reason: 'Leave request not found' }]);
  });

  it('needs a reason to reject many', async () => {
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/bulk-reject').send({ ids: [50] })).status).toBe(422);
  });

  it('needs at least one request', async () => {
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/bulk-approve').send({ ids: [] })).status).toBe(422);
  });
});

describe('Leave Requests: attachments', () => {
  it('lets an approver in scope download the file', async () => {
    repo.attachmentOwner.mockResolvedValue(9);
    const res = await (await signedIn(VIEW)).get('/uploads/leave-requests/proof.pdf');
    expect(res.status).not.toBe(403);
  });
});
