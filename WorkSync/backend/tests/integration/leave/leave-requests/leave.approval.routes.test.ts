import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { leaveRequestRepository } from '../../../../src/repositories/leave/leave.request.repository.js';
import { leaveTypeRepository } from '../../../../src/repositories/leave/leave.leaveType.repository.js';
import { adminUser } from '../../../fixtures/users.js';
import { liveEvents } from '../../../../src/utils/liveEvents.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/leave/leave.request.repository.js', () => ({
  connection: {},
  leaveRequestRepository: {
    transaction: vi.fn(), listInScope: vi.fn(), onLeaveToo: vi.fn(), findById: vi.fn(), lockBalance: vi.fn(), balanceOf: vi.fn(), lockStatus: vi.fn(), waitingDays: vi.fn(),
    update: vi.fn(), deduct: vi.fn(), refund: vi.fn(), attachmentOwner: vi.fn(),
    employeeContext: vi.fn(), weeklyOffs: vi.fn(), holidays: vi.fn(), ofTypeBetween: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/leave/leave.leaveType.repository.js', () => ({ leaveTypeRepository: { findById: vi.fn() } }));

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

const TYPE = {
  id: 2, name: 'Annual Leave', total_days: 20, is_active: true, exclude_company_leaves: true, exclude_holidays: true, max_days_per_request: null, require_attachment: false,
  max_days_per_month: null, allow_half_day: true, min_notice_days: 0, eligible_gender: 'all', min_service_months: 0, attachment_after_days: null,
};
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
  repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: '2020-01-01', department_id: 1, job_position_id: 1, company_id: 1 });
  repo.weeklyOffs.mockResolvedValue([{ weekday: 6, week_of_month: null }, { weekday: 7, week_of_month: null }]);
  repo.holidays.mockResolvedValue([]);
  repo.ofTypeBetween.mockResolvedValue([]);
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

  it('says so when the employee cancelled the request while it was open, and moves no days', async () => {
    repo.lockStatus.mockResolvedValue('cancelled');
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({});
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already cancelled this request/);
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

/** The type's rules can be edited while a request waits: it is approved only if it still follows them (notice is counted from the day it was made). */
describe('Leave Requests: approve after the rules of the type changed', () => {
  const approve = async () => (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/approve').send({});
  const refused = async (typePatch: Record<string, unknown>, rowPatch: Record<string, unknown> = {}) => {
    types.findById.mockResolvedValue({ ...TYPE, ...typePatch } as never);
    repo.findById.mockResolvedValue({ ...ROW, ...rowPatch });
    const res = await approve();
    expect(repo.deduct).not.toHaveBeenCalled();
    return res;
  };

  it('does not approve a half day once the type stops allowing half days, and says which rule', async () => {
    const res = await refused({ name: 'Annual Leave', allow_half_day: false }, { start_breakdown: 'first_half' });
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('This request no longer follows the rules of Annual Leave: Annual Leave does not allow half days. Reject it, or ask Hannah Kim to apply again.');
  });

  it('does not approve it once the type is open to the other gender, or needs more service', async () => {
    expect((await refused({ eligible_gender: 'male' })).body.message).toMatch(/open to men only/);
    repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: '2027-02-01', department_id: 1, job_position_id: 1, company_id: 1 });
    expect((await refused({ min_service_months: 3 })).body.message).toMatch(/after 3 months of service/);
  });

  it('counts the notice from the day the request was made, so a request does not go wrong just by waiting', async () => {
    types.findById.mockResolvedValue({ ...TYPE, min_notice_days: 30 } as never);
    expect((await approve()).status).toBe(200); // made 2026-12-01 for 2027-03-01: three months ahead
    vi.clearAllMocks();
    repo.transaction.mockImplementation(async (work) => work({} as never));
    repo.lockStatus.mockResolvedValue('requested');
    repo.lockBalance.mockResolvedValue({ id: 1, total_days: 20, used_days: 2 });
    repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: '2020-01-01', department_id: 1, job_position_id: 1, company_id: 1 });
    repo.weeklyOffs.mockResolvedValue([]); repo.holidays.mockResolvedValue([]); repo.ofTypeBetween.mockResolvedValue([]);
    const res = await refused({ min_notice_days: 30 }, { created_at: '2027-02-20T00:00:00Z' });
    expect(res.body.message).toMatch(/must be asked for at least 30 days before it starts/);
  });

  it('does not approve a request that is longer than the type now allows, or over its monthly limit', async () => {
    expect((await refused({ max_days_per_request: 1 })).body.message).toMatch(/allows at most 1 day in one request/);
    repo.ofTypeBetween.mockResolvedValue([{ id: 60, start_date: '2027-03-15', end_date: '2027-03-15', start_breakdown: 'full', end_breakdown: 'full' }]);
    expect((await refused({ max_days_per_month: 2 })).body.message).toMatch(/at most 2 days a month\. March 2027: 1 day already taken or waiting, 2 days asked\./);
  });

  it('needs the attachment the type now asks for, and approves once there is one', async () => {
    expect((await refused({ attachment_after_days: 1 })).body.message).toMatch(/needs an attachment for more than 1 day/);
    types.findById.mockResolvedValue({ ...TYPE, attachment_after_days: 1 } as never);
    repo.findById.mockResolvedValue({ ...ROW, attachment_url: '/uploads/leave-requests/a.pdf', attachment_name: 'a.pdf' });
    expect((await approve()).status).toBe(200);
  });

  it('shows the approver the rule a waiting request no longer follows, and nothing for one that is fine or already decided', async () => {
    const agent = await signedIn(VIEW);
    expect((await agent.get('/api/leave/requests/50')).body.policy_problem).toBeNull();
    types.findById.mockResolvedValue({ ...TYPE, max_days_per_request: 1 } as never);
    expect((await agent.get('/api/leave/requests/50')).body.policy_problem).toBe('Annual Leave allows at most 1 day in one request.');
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' });
    expect((await agent.get('/api/leave/requests/50')).body.policy_problem).toBeNull();
  });

  it('bulk approve skips such a request with the reason and approves the others', async () => {
    types.findById.mockResolvedValueOnce({ ...TYPE, max_days_per_request: 1 } as never).mockResolvedValue(TYPE as never);
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/bulk-approve').send({ ids: [50, 51] });
    expect(res.body.done).toBe(1);
    expect(res.body.skipped).toEqual([{ id: 50, reason: expect.stringMatching(/no longer follows the rules of Annual Leave/) }]);
  });
});

describe('Leave Requests: reject', () => {
  it('needs a reason', async () => {
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({});
    expect(res.status).toBe(422);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects without touching the balance', async () => {
    const publish = vi.spyOn(liveEvents, 'publish');
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({ reason: 'Busy week' });
    expect(res.status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'rejected', decision_reason: 'Busy week' }), expect.anything());
    expect(publish).toHaveBeenCalledWith('attendance');
    expect(repo.deduct).not.toHaveBeenCalled();
    expect(repo.refund).not.toHaveBeenCalled();
  });

  it('refuses a request that was already decided', async () => {
    repo.lockStatus.mockResolvedValue('rejected');
    expect((await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({ reason: 'x' })).status).toBe(409);
  });
});

const STARTED = { ...ROW, status: 'approved' as const, start_date: '2026-12-01', end_date: '2026-12-02' };

describe('Leave Requests: reject approved leave before it starts', () => {
  it('gives the days back and marks it rejected, with the reason', async () => {
    repo.lockStatus.mockResolvedValue('approved');
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' });
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({ reason: 'Release week, please move it' });
    expect(res.status).toBe(200);
    expect(repo.refund).toHaveBeenCalledWith(expect.objectContaining({ id: 50, days: 2 }), 5, expect.anything());
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'rejected', decision_reason: 'Release week, please move it' }), expect.anything());
  });

  it('offers Reject (not Cancel) on approved leave that has not started, and Cancel (not Reject) once it has', async () => {
    repo.listInScope.mockResolvedValue({ rows: [{ ...ROW, id: 50, status: 'approved' }, { ...STARTED, id: 51 }], total: 2 });
    const res = await (await signedIn(VIEW, APPROVE, EDIT)).get('/api/leave/requests');
    expect(res.body.data.map((row: { can: object }) => row.can)).toEqual([
      { approve: false, reject: true, cancel: false },
      { approve: false, reject: false, cancel: true },
    ]);
  });

  it('refuses leave that has already started and points to HR cancel', async () => {
    repo.findById.mockResolvedValue(STARTED);
    const res = await (await signedIn(VIEW, APPROVE)).post('/api/leave/requests/50/reject').send({ reason: 'Too late' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already started/);
    expect(repo.refund).not.toHaveBeenCalled();
  });
});

describe('Leave Requests: HR cancel', () => {
  it('gives the days of approved leave that has started back', async () => {
    repo.lockStatus.mockResolvedValue('approved');
    repo.findById.mockResolvedValue(STARTED);
    const res = await (await signedIn(VIEW, EDIT)).post('/api/leave/requests/50/cancel').send({ reason: 'Project need' });
    expect(res.status).toBe(200);
    expect(repo.refund).toHaveBeenCalledWith(expect.objectContaining({ id: 50, days: 2 }), 5, expect.anything());
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'cancelled' }), expect.anything());
  });

  it('does not cancel leave that has not started: it is rejected instead', async () => {
    repo.lockStatus.mockResolvedValue('approved');
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' });
    const res = await (await signedIn(VIEW, EDIT)).post('/api/leave/requests/50/cancel').send({});
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/reject it instead/);
    expect(repo.refund).not.toHaveBeenCalled();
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
