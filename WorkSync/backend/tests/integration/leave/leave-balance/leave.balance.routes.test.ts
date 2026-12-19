import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { liveEvents } from '../../../../src/utils/liveEvents.js';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { leaveBalanceRepository } from '../../../../src/repositories/leave/leave.balance.repository.js';
import { leaveTypeRepository } from '../../../../src/repositories/leave/leave.leaveType.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/leave/leave.balance.repository.js', () => ({
  leaveBalanceRepository: { list: vi.fn(), findById: vi.fn(), alreadyAssigned: vi.fn(), activeEmployeeIds: vi.fn(), notOfGender: vi.fn(), assign: vi.fn(), adjust: vi.fn(), remove: vi.fn(), ledger: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.leaveType.repository.js', () => ({ leaveTypeRepository: { findById: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const balances = vi.mocked(leaveBalanceRepository);
const leaveTypes = vi.mocked(leaveTypeRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
/** Signs in (as employee 9) holding exactly these keys, each with the given scope (none given = Super Admin). `roleKey` is the system role they hold (default none). */
async function signedIn(scope: string, ...keys: string[]) { return signedInAs('custom', scope, ...keys); }
async function signedInAs(roleKey: string, scope: string, ...keys: string[]) {
  const user = adminUser({ id: 5, username: 'daniel', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [{ ...ROLE, key: roleKey }], grants: keys.map((key) => ({ role_id: 4, key, scope })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'daniel', password: 'admin' });
  return agent;
}

const ROW = {
  id: 1, employee_id: 3, employee_name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null, leave_type_id: 2, leave_type_name: 'Annual Leave', payment: 'paid' as const,
  assigned_days: 20, carryforward_days: 5, used_days: 4, assigned_date: '2027-01-01', carryforward_expires_on: null, updated_at: '2027-01-01T00:00:00Z',
};
const LEAVE_TYPE = { id: 2, name: 'Annual Leave', total_days: 20, is_active: true, eligible_gender: 'all' };
const ASSIGN = { employee_ids: [3, 4], leave_type_id: 2, days: 20, assigned_date: '2027-01-01' };

beforeEach(() => {
  vi.clearAllMocks();
  balances.list.mockResolvedValue({ rows: [ROW], total: 1 });
  balances.findById.mockResolvedValue(ROW);
  balances.alreadyAssigned.mockResolvedValue([]);
  balances.activeEmployeeIds.mockImplementation(async (ids) => ids);
  balances.notOfGender.mockResolvedValue([]);
  balances.assign.mockResolvedValue([10, 11]);
  balances.adjust.mockResolvedValue('ok');
  balances.ledger.mockResolvedValue([]);
  leaveTypes.findById.mockResolvedValue(LEAVE_TYPE as never);
});

describe('Leave Balance (my balance, my team)', () => {
  it('an employee sees their own balances: the figures are worked out and no edit or delete is offered', async () => {
    const res = await (await signedIn('own', 'leave.leave_balance.view')).get('/api/leave/balances?view=own');
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ total_days: 25, available_days: 21, used_days: 4, can: { edit: false, delete: false } });
    expect(balances.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }), { scope: 'own', employeeId: 9 }, 'view');
  });

  it('an employee has no Team Balance tab (the team view is refused)', async () => {
    expect((await (await signedIn('own', 'leave.leave_balance.view')).get('/api/leave/balances?view=team')).status).toBe(403);
  });

  it('a reporting manager gets the team view with their own scope', async () => {
    const res = await (await signedIn('direct_reports', 'leave.leave_balance.view')).get('/api/leave/balances?view=team');
    expect(res.status).toBe(200);
    expect(balances.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }), { scope: 'direct_reports', employeeId: 9 }, 'view');
  });

  it('refuses anyone without the Leave Balance key', async () => {
    expect((await (await signedIn('all', 'leave.holiday.view')).get('/api/leave/balances?view=own')).status).toBe(403);
  });
});

describe('Assigned Leave (HR)', () => {
  it('lists every balance in scope for someone who may view it, with edit and delete by key', async () => {
    const res = await (await signedIn('all', 'leave.assigned_leave.view', 'leave.assigned_leave.edit', 'leave.assigned_leave.delete')).get('/api/leave/assigned-leaves');
    expect(res.status).toBe(200);
    expect(balances.list).toHaveBeenLastCalledWith(expect.anything(), { scope: 'all', employeeId: 9 }, 'scope');
    expect(res.body.data[0].can).toEqual({ edit: true, delete: false }); // 4 days were used: kept
  });

  it('an unused balance can be deleted by someone who holds the delete key', async () => {
    balances.list.mockResolvedValue({ rows: [{ ...ROW, used_days: 0 }], total: 1 });
    const res = await (await signedIn('all', 'leave.assigned_leave.view', 'leave.assigned_leave.delete')).get('/api/leave/assigned-leaves');
    expect(res.body.data[0].can.delete).toBe(true);
  });

  it('refuses people without the Assigned Leave key, even with Leave Balance', async () => {
    const agent = await signedIn('all', 'leave.leave_balance.view');
    expect((await agent.get('/api/leave/assigned-leaves')).status).toBe(403);
    expect((await agent.post('/api/leave/assigned-leaves').send(ASSIGN)).status).toBe(403);
    expect((await agent.put('/api/leave/assigned-leaves/1').send({})).status).toBe(403);
    expect((await agent.delete('/api/leave/assigned-leaves/1')).status).toBe(403);
  });

  it('each action has its own key', async () => {
    expect((await (await signedIn('all', 'leave.assigned_leave.create')).post('/api/leave/assigned-leaves').send(ASSIGN)).status).toBe(201);
    expect((await (await signedIn('all', 'leave.assigned_leave.edit')).put('/api/leave/assigned-leaves/1').send({ assigned_days: 20, carryforward_days: 5, assigned_date: '2027-01-01' })).status).toBe(200);
    expect((await (await signedIn('all', 'leave.assigned_leave.delete')).delete('/api/leave/assigned-leaves/1')).status).toBe(409); // 4 days used
  });
});

describe('assigning leave', () => {
  it('creates one balance per chosen employee', async () => {
    const res = await (await signedIn('all', 'leave.assigned_leave.create')).post('/api/leave/assigned-leaves').send(ASSIGN);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ created: 2, ids: [10, 11] });
    expect(balances.assign).toHaveBeenCalledWith(expect.objectContaining({ employee_ids: [3, 4], leave_type_id: 2, days: 20, carryforward_days: 0 }), 5);
  });

  it('needs employees, a leave type, a date, and at least half a day in whole or half days', async () => {
    const agent = await signedIn('all', 'leave.assigned_leave.create');
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...ASSIGN, employee_ids: [] })).status).toBe(422);
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...ASSIGN, days: 0 })).status).toBe(422);
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...ASSIGN, days: 1.3 })).status).toBe(422);
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...ASSIGN, days: 400 })).status).toBe(422);
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...ASSIGN, assigned_date: '2027-02-30' })).status).toBe(422);
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...ASSIGN, days: 1.5 })).status).toBe(201);
  });

  it('names the employees who already have that leave type', async () => {
    balances.alreadyAssigned.mockResolvedValue(['Priya Raman']);
    const res = await (await signedIn('all', 'leave.assigned_leave.create')).post('/api/leave/assigned-leaves').send(ASSIGN);
    expect(res.status).toBe(422);
    expect(res.body.errors.employee_ids).toMatch(/Priya Raman already has Annual Leave/);
    expect(balances.assign).not.toHaveBeenCalled();
  });

  it('carry forward days must match the leave type: none when it carries nothing, never above its limit', async () => {
    const agent = await signedIn('all', 'leave.assigned_leave.create');
    const carry = { ...ASSIGN, carryforward_days: 3 };
    leaveTypes.findById.mockResolvedValue({ ...LEAVE_TYPE, carryforward: 'none', carryforward_max: null } as never);
    expect((await agent.post('/api/leave/assigned-leaves').send(carry)).body.errors.carryforward_days).toMatch(/does not carry days forward/);
    leaveTypes.findById.mockResolvedValue({ ...LEAVE_TYPE, carryforward: 'carry', carryforward_max: 2 } as never);
    expect((await agent.post('/api/leave/assigned-leaves').send(carry)).body.errors.carryforward_days).toMatch(/at most 2 days/);
    expect((await agent.post('/api/leave/assigned-leaves').send({ ...carry, carryforward_days: 2 })).status).toBe(201);
    expect(balances.assign).toHaveBeenCalledTimes(1);
  });

  it('a leave type open to one gender cannot be given to people of the other, and the message names them', async () => {
    const agent = await signedIn('all', 'leave.assigned_leave.create');
    leaveTypes.findById.mockResolvedValue({ ...LEAVE_TYPE, name: 'Menstrual Leave', eligible_gender: 'female' } as never);
    balances.notOfGender.mockResolvedValue(['Marcus Lee']);
    const res = await agent.post('/api/leave/assigned-leaves').send(ASSIGN);
    expect(res.status).toBe(422);
    expect(res.body.errors.employee_ids).toMatch(/Menstrual Leave is open to women only, so it cannot be given to Marcus Lee/);
    expect(balances.notOfGender).toHaveBeenCalledWith([3, 4], 'female');
    expect(balances.assign).not.toHaveBeenCalled();
    balances.notOfGender.mockResolvedValue([]);
    expect((await agent.post('/api/leave/assigned-leaves').send(ASSIGN)).status).toBe(201);
  });

  it('refuses an archived leave type and one without a yearly limit', async () => {
    const agent = await signedIn('all', 'leave.assigned_leave.create');
    leaveTypes.findById.mockResolvedValue({ ...LEAVE_TYPE, is_active: false } as never);
    expect((await agent.post('/api/leave/assigned-leaves').send(ASSIGN)).body.errors.leave_type_id).toMatch(/inactive/);
    leaveTypes.findById.mockResolvedValue({ ...LEAVE_TYPE, total_days: 0 } as never);
    expect((await agent.post('/api/leave/assigned-leaves').send(ASSIGN)).body.errors.leave_type_id).toMatch(/no yearly limit/);
  });

  it('refuses a retired employee', async () => {
    balances.activeEmployeeIds.mockResolvedValue([3]);
    expect((await (await signedIn('all', 'leave.assigned_leave.create')).post('/api/leave/assigned-leaves').send(ASSIGN)).body.errors.employee_ids).toMatch(/no longer active/);
  });

  it('nobody gives leave to themselves, except Super Admin', async () => {
    const own = { ...ASSIGN, employee_ids: [9] };
    const refused = await (await signedIn('all', 'leave.assigned_leave.create')).post('/api/leave/assigned-leaves').send(own);
    expect(refused.status).toBe(403);
    expect(refused.body.message).toMatch(/cannot assign leave to yourself/);
    expect((await (await signedIn('')).post('/api/leave/assigned-leaves').send(own)).status).toBe(201);
  });
});

/** The HR ladder: Super Admin > HR Manager > HR Executive > everyone else (access.service.ts). */
describe('Assigned Leave follows the HR ladder', () => {
  const RANKS = new Map([[3, 2], [4, 3], [5, 1]]); // employee 3 is an HR executive, 4 the HR manager, 5 a plain employee
  beforeEach(() => { access.ranksOf.mockImplementation(async (ids) => new Map(ids.filter((id) => RANKS.has(id)).map((id) => [id, RANKS.get(id)!]))); });
  const give = (employeeIds: number[]) => ({ ...ASSIGN, employee_ids: employeeIds });
  const CREATE = 'leave.assigned_leave.create';

  it('an HR executive gives leave to employees, but not to another HR executive or to the HR manager', async () => {
    const agent = await signedInAs('hr_executive', 'all', CREATE);
    expect((await agent.post('/api/leave/assigned-leaves').send(give([5]))).status).toBe(201);
    const peer = await agent.post('/api/leave/assigned-leaves').send(give([3]));
    expect(peer.status).toBe(403);
    expect(peer.body.message).toMatch(/cannot assign leave to/);
    expect((await agent.post('/api/leave/assigned-leaves').send(give([4]))).status).toBe(403);
    expect((await agent.post('/api/leave/assigned-leaves').send(give([5, 3]))).status).toBe(403);
  });

  it('the HR manager gives leave to every HR executive, but not to another HR manager', async () => {
    const agent = await signedInAs('hr_manager', 'all', CREATE);
    expect((await agent.post('/api/leave/assigned-leaves').send(give([3, 5]))).status).toBe(201);
    RANKS.set(6, 3);
    expect((await agent.post('/api/leave/assigned-leaves').send(give([6]))).status).toBe(403);
    RANKS.delete(6);
  });

  it('the Super Admin gives leave to the HR manager', async () => {
    expect((await (await signedIn('')).post('/api/leave/assigned-leaves').send(give([4]))).status).toBe(201);
  });

  it('an HR executive cannot change or delete the balance of another HR executive, and the row offers no edit or delete', async () => {
    balances.findById.mockResolvedValue({ ...ROW, employee_id: 3, used_days: 0 });
    balances.list.mockResolvedValue({ rows: [{ ...ROW, employee_id: 3, used_days: 0 }, { ...ROW, id: 2, employee_id: 5, used_days: 0 }], total: 2 });
    const agent = await signedInAs('hr_executive', 'all', 'leave.assigned_leave.view', 'leave.assigned_leave.edit', 'leave.assigned_leave.delete');
    const list = await agent.get('/api/leave/assigned-leaves');
    expect(list.body.data.map((row: { can: object }) => row.can)).toEqual([{ edit: false, delete: false }, { edit: true, delete: true }]);
    expect((await agent.put('/api/leave/assigned-leaves/1').send({ assigned_days: 18, carryforward_days: 5, assigned_date: '2027-01-01', note: 'x' })).status).toBe(403);
    expect((await agent.delete('/api/leave/assigned-leaves/1')).status).toBe(403);
  });
});

describe('changing and removing a balance', () => {
  const CHANGE = { assigned_days: 18, carryforward_days: 5, assigned_date: '2027-01-01', note: 'Joined mid year' };

  it('checks a changed carry forward figure against the leave type, and leaves an unchanged one alone', async () => {
    const agent = await signedIn('all', 'leave.assigned_leave.edit');
    leaveTypes.findById.mockResolvedValue({ ...LEAVE_TYPE, carryforward: 'carry', carryforward_max: 4 } as never);
    expect((await agent.put('/api/leave/assigned-leaves/1').send({ ...CHANGE, carryforward_days: 6 })).body.errors.carryforward_days).toMatch(/at most 4 days/);
    expect((await agent.put('/api/leave/assigned-leaves/1').send(CHANGE)).status).toBe(200); // still the 5 days it already had
  });

  it('records the change with its reason', async () => {
    const res = await (await signedIn('all', 'leave.assigned_leave.edit')).put('/api/leave/assigned-leaves/1').send(CHANGE);
    expect(res.status).toBe(200);
    expect(balances.adjust).toHaveBeenCalledWith(1, expect.objectContaining({ assigned_days: 18, note: 'Joined mid year' }), 5);
  });

  it('cannot go below what approved leave has used', async () => {
    balances.adjust.mockResolvedValue('below_used');
    const res = await (await signedIn('all', 'leave.assigned_leave.edit')).put('/api/leave/assigned-leaves/1').send({ ...CHANGE, assigned_days: 1, carryforward_days: 0 });
    expect(res.status).toBe(422);
    expect(res.body.errors.assigned_days).toMatch(/4 days have already been used/);
  });

  it('nobody changes or deletes their own balance, except Super Admin', async () => {
    balances.findById.mockResolvedValue({ ...ROW, employee_id: 9, used_days: 0 });
    const agent = await signedIn('all', 'leave.assigned_leave.edit', 'leave.assigned_leave.delete');
    expect((await agent.put('/api/leave/assigned-leaves/1').send(CHANGE)).status).toBe(403);
    expect((await agent.delete('/api/leave/assigned-leaves/1')).status).toBe(403);
    expect((await (await signedIn('')).delete('/api/leave/assigned-leaves/1')).status).toBe(200);
  });

  it('a balance with leave taken is kept; an unused one is deleted', async () => {
    const agent = await signedIn('all', 'leave.assigned_leave.delete');
    const kept = await agent.delete('/api/leave/assigned-leaves/1');
    expect(kept.status).toBe(409);
    expect(balances.remove).not.toHaveBeenCalled();
    balances.findById.mockResolvedValue({ ...ROW, used_days: 0 });
    const publish = vi.spyOn(liveEvents, 'publish');
    expect((await agent.delete('/api/leave/assigned-leaves/1')).status).toBe(200);
    expect(balances.remove).toHaveBeenCalledWith(1);
    // other open screens (the employee's balance cards) reload at once
    expect(publish).toHaveBeenCalledWith('attendance');
  });

  it('answers 404 for a missing balance', async () => {
    balances.findById.mockResolvedValue(undefined);
    expect((await (await signedIn('all', 'leave.assigned_leave.edit')).put('/api/leave/assigned-leaves/9').send(CHANGE)).status).toBe(404);
  });

  it('reports a balance\'s ledger history, for the delete-confirmation dialog', async () => {
    expect((await (await signedIn('all', 'leave.assigned_leave.view')).get('/api/leave/assigned-leaves/1/usage')).status).toBe(403);
    balances.ledger.mockResolvedValue([{ id: 1, change_days: 20, reason: 'assigned', balance_after: 20, note: null, actor_name: 'Olivia Bennett', created_at: '2027-01-01T00:00:00Z' }] as never);
    const res = await (await signedIn('all', 'leave.assigned_leave.delete')).get('/api/leave/assigned-leaves/1/usage');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ record_label: 'Priya Raman — Annual Leave', blocked: [], related: [{ key: 'ledger', label: 'Ledger History', count: 1 }] });
    balances.findById.mockResolvedValue(undefined);
    expect((await (await signedIn('all', 'leave.assigned_leave.delete')).get('/api/leave/assigned-leaves/9/usage')).status).toBe(404);
  });
});

describe('the history of a balance', () => {
  it('is shown to someone whose Leave Balance or Assigned Leave scope reaches the owner', async () => {
    expect((await (await signedIn('all', 'leave.leave_balance.view')).get('/api/leave/balances/1/ledger')).status).toBe(200);
    expect((await (await signedIn('all', 'leave.assigned_leave.view')).get('/api/leave/balances/1/ledger')).status).toBe(200);
  });

  it('is refused without either key, and a missing balance is 404', async () => {
    expect((await (await signedIn('all', 'leave.holiday.view')).get('/api/leave/balances/1/ledger')).status).toBe(403);
    balances.findById.mockResolvedValue(undefined);
    expect((await (await signedIn('all', 'leave.leave_balance.view')).get('/api/leave/balances/9/ledger')).status).toBe(404);
  });
});
