import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { leaveRequestRepository } from '../../../../src/repositories/leave/leave.request.repository.js';
import { leaveTypeRepository } from '../../../../src/repositories/leave/leave.leaveType.repository.js';
import { companyToday } from '../../../../src/utils/companyTime.js';
import { addDays, isoWeekday } from '../../../../src/utils/leaveCalendar.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/leave/leave.request.repository.js', () => ({
  connection: {},
  leaveRequestRepository: {
    transaction: vi.fn(), list: vi.fn(), findById: vi.fn(), employeeContext: vi.fn(), weeklyOffs: vi.fn(), holidays: vi.fn(), restrictedPeriods: vi.fn(), occupied: vi.fn(), ofTypeBetween: vi.fn(),
    lockBalance: vi.fn(), balanceOf: vi.fn(), lockStatus: vi.fn(), waitingDays: vi.fn(), insert: vi.fn(), update: vi.fn(), remove: vi.fn(), deduct: vi.fn(), refund: vi.fn(), attachmentOwner: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/leave/leave.leaveType.repository.js', () => ({ leaveTypeRepository: { findById: vi.fn() } }));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(leaveRequestRepository);
const types = vi.mocked(leaveTypeRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const ALL_KEYS = ['leave.my_leave_request.view', 'leave.my_leave_request.create', 'leave.my_leave_request.edit', 'leave.my_leave_request.delete'];
/** Signs in as employee 9 holding these keys (own scope); none given = Super Admin, who has no employee record. */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'daniel', employee_id: keys.length ? 9 : null });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'own' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'daniel', password: 'admin' });
  return agent;
}

const today = companyToday();
/** The first Monday at least `minDays` from today: a fixed weekday makes the weekend rules testable on any day the suite runs. */
const mondayAfter = (minDays: number) => { let date = addDays(today, minDays); while (isoWeekday(date) !== 1) date = addDays(date, 1); return date; };
const MONDAY = mondayAfter(10);
const TYPE = { id: 2, name: 'Annual Leave', total_days: 20, is_active: true, require_approval: true, require_attachment: false, exclude_company_leaves: true, exclude_holidays: true, max_days_per_request: null,
  max_days_per_month: null, allow_half_day: true, min_notice_days: 0, eligible_gender: 'all', min_service_months: 0, attachment_after_days: null };
const ROW = {
  id: 50, employee_id: 9, employee_name: 'Daniel Nguyen', badge_id: 'EMP0002', photo_url: null, leave_type_id: 2, leave_type_name: 'Annual Leave', payment: 'paid' as const,
  start_date: MONDAY, end_date: addDays(MONDAY, 1), start_breakdown: 'full' as const, end_breakdown: 'full' as const, days: 2, description: 'Family trip', attachment_url: null, attachment_name: null,
  status: 'requested' as const, decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2026-12-01T00:00:00Z',
};
const body = (patch: Record<string, unknown> = {}) => ({ leave_type_id: 2, start_date: MONDAY, end_date: addDays(MONDAY, 1), description: 'Family trip', ...patch });
const preview = (agent: request.Agent, patch: Record<string, string> = {}) => agent.get('/api/leave/my-requests/preview').query({ leave_type_id: '2', start_date: MONDAY, end_date: addDays(MONDAY, 1), ...patch });

beforeEach(() => {
  vi.clearAllMocks();
  repo.transaction.mockImplementation(async (work) => work({} as never));
  repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: '2020-01-01', department_id: 1, job_position_id: 1, company_id: 1 });
  repo.weeklyOffs.mockResolvedValue([{ weekday: 6, week_of_month: null }, { weekday: 7, week_of_month: null }]);
  repo.holidays.mockResolvedValue([]);
  repo.restrictedPeriods.mockResolvedValue([]);
  repo.occupied.mockResolvedValue([]);
  repo.ofTypeBetween.mockResolvedValue([]);
  repo.balanceOf.mockResolvedValue({ id: 1, total_days: 20, used_days: 2 });
  repo.lockBalance.mockResolvedValue({ id: 1, total_days: 20, used_days: 2 });
  repo.waitingDays.mockResolvedValue(0);
  repo.insert.mockResolvedValue(50);
  repo.findById.mockResolvedValue(ROW);
  repo.lockStatus.mockResolvedValue('requested');
  repo.list.mockResolvedValue({ rows: [ROW], total: 1 });
  repo.attachmentOwner.mockResolvedValue(9);
  types.findById.mockResolvedValue(TYPE as never);
});

describe('My Leave Requests: access', () => {
  it('lists only the signed-in employee’s own requests', async () => {
    const res = await (await signedIn(...ALL_KEYS)).get('/api/leave/my-requests');
    expect(res.status).toBe(200);
    expect(repo.list).toHaveBeenCalledWith(9, expect.anything());
    expect(res.body.data[0]).toMatchObject({ id: 50, days: 2, status: 'requested', can: { edit: true, cancel: true, delete: true } });
  });

  it('refuses people without the keys, each action by its own key', async () => {
    expect((await (await signedIn('leave.holiday.view')).get('/api/leave/my-requests')).status).toBe(403);
    const viewer = await signedIn('leave.my_leave_request.view');
    expect((await viewer.post('/api/leave/my-requests').field('data', JSON.stringify(body()))).status).toBe(403);
    expect((await viewer.put('/api/leave/my-requests/50').field('data', JSON.stringify(body()))).status).toBe(403);
    expect((await viewer.post('/api/leave/my-requests/50/cancel')).status).toBe(403);
    expect((await viewer.delete('/api/leave/my-requests/50')).status).toBe(403);
  });

  it('another employee’s request is not found (nobody reaches it by id)', async () => {
    repo.findById.mockResolvedValue({ ...ROW, employee_id: 3 });
    const agent = await signedIn(...ALL_KEYS);
    expect((await agent.get('/api/leave/my-requests/50')).status).toBe(404);
    expect((await agent.put('/api/leave/my-requests/50').field('data', JSON.stringify(body()))).status).toBe(404);
    expect((await agent.post('/api/leave/my-requests/50/cancel')).status).toBe(404);
    expect((await agent.delete('/api/leave/my-requests/50')).status).toBe(404);
  });

  it('a login without an employee record (Super Admin) sees an empty list and cannot apply', async () => {
    const admin = await signedIn();
    expect((await admin.get('/api/leave/my-requests')).body.data).toEqual([]);
    expect((await admin.post('/api/leave/my-requests').field('data', JSON.stringify(body()))).status).toBe(403);
  });
});

describe('the rules, as the live preview and the save both apply them', () => {
  it('counts the days and says how many the balance has left', async () => {
    const res = await preview(await signedIn(...ALL_KEYS));
    expect(res.body).toEqual({ days: 2, available_days: 18, errors: {} });
  });

  it('skips weekly offs: Friday to Monday is two days', async () => {
    const friday = addDays(MONDAY, -3);
    const res = await preview(await signedIn(...ALL_KEYS), { start_date: friday, end_date: MONDAY });
    expect(res.body.days).toBe(2);
  });

  it('says the end date is before the start date, not that no leave day is counted', async () => {
    const res = await preview(await signedIn(...ALL_KEYS), { start_date: addDays(MONDAY, 1), end_date: MONDAY });
    expect(res.body.errors).toEqual({ end_date: 'End date cannot be before the start date' });
  });

  it('counts the weekend when the leave type does not skip weekly offs (sick leave)', async () => {
    types.findById.mockResolvedValue({ ...TYPE, exclude_company_leaves: false } as never);
    const res = await preview(await signedIn(...ALL_KEYS), { start_date: addDays(MONDAY, -3), end_date: MONDAY });
    expect(res.body.days).toBe(4);
  });

  it('skips a holiday', async () => {
    repo.holidays.mockResolvedValue([{ name: 'Founders Day', start_date: MONDAY, end_date: MONDAY, is_recurring: false }]);
    // Friday to Tuesday: the weekend and the Monday holiday in the middle are skipped.
    expect((await preview(await signedIn(...ALL_KEYS), { start_date: addDays(MONDAY, -3), end_date: addDays(MONDAY, 1) })).body.days).toBe(2);
  });

  it('counts half days as 0.5', async () => {
    const res = await preview(await signedIn(...ALL_KEYS), { end_date: MONDAY, start_breakdown: 'first_half' });
    expect(res.body.days).toBe(0.5);
  });

  it('refuses a request that starts or ends on a weekly off, whatever the leave type says', async () => {
    const saturday = addDays(MONDAY, -2);
    const sunday = addDays(MONDAY, -1);
    const agent = await signedIn(...ALL_KEYS);
    const starts = (await preview(agent, { start_date: saturday, end_date: MONDAY })).body;
    expect(starts.errors.start_date).toMatch(/is a weekly off \(Saturday\)\. Leave cannot start on it/);
    expect(starts.errors.end_date).toBeUndefined();
    const ends = (await preview(agent, { start_date: addDays(MONDAY, -3), end_date: sunday })).body;
    expect(ends.errors.end_date).toMatch(/is a weekly off \(Sunday\)\. Leave cannot end on it/);
    types.findById.mockResolvedValue({ ...TYPE, exclude_company_leaves: false } as never);
    expect((await preview(agent, { start_date: saturday, end_date: MONDAY })).body.errors.start_date).toMatch(/weekly off/);
    expect((await preview(agent, { start_date: saturday, end_date: sunday })).body.errors).toMatchObject({ start_date: expect.any(String), end_date: expect.any(String) });
  });

  it('refuses a request that starts or ends on a holiday, naming it', async () => {
    repo.holidays.mockResolvedValue([{ name: 'Founders Day', start_date: MONDAY, end_date: MONDAY, is_recurring: false }]);
    const agent = await signedIn(...ALL_KEYS);
    expect((await preview(agent, { start_date: MONDAY, end_date: addDays(MONDAY, 1) })).body.errors.start_date).toMatch(/is a holiday \(Founders Day\)\. Leave cannot start on it/);
    expect((await preview(agent, { start_date: addDays(MONDAY, -3), end_date: MONDAY })).body.errors.end_date).toMatch(/holiday \(Founders Day\)\. Leave cannot end on it/);
  });

  it('does not save a request that starts on a weekly off or a holiday', async () => {
    const agent = await signedIn(...ALL_KEYS);
    const res = await agent.post('/api/leave/my-requests').field('data', JSON.stringify(body({ start_date: addDays(MONDAY, -2), end_date: MONDAY })));
    expect(res.status).toBe(422);
    expect(res.body.errors.start_date).toMatch(/weekly off/);
    expect(repo.insert).not.toHaveBeenCalled();
  });

  describe('leave type policies', () => {
    const ask = async (typePatch: Record<string, unknown>, query: Record<string, string> = {}) => {
      types.findById.mockResolvedValue({ ...TYPE, name: 'Menstrual Leave', ...typePatch } as never);
      return preview(await signedIn(...ALL_KEYS), query);
    };

    it('a monthly limit counts the leave the employee already has that month (waiting or approved), and refuses a request that goes over', async () => {
      // One day already taken on the first Monday of the month of MONDAY; asking for 2 more days in that month is over a limit of 2.
      repo.ofTypeBetween.mockResolvedValue([{ id: 7, start_date: MONDAY, end_date: MONDAY, start_breakdown: 'full', end_breakdown: 'full' }]);
      const over = (await ask({ max_days_per_month: 2 })).body;
      expect(over.errors.start_date).toMatch(/Menstrual Leave allows at most 2 days a month\. .+: 1 day already taken or waiting, 2 days asked\./);
      const fits = (await ask({ max_days_per_month: 3 })).body;
      expect(fits.errors).toEqual({});
    });

    it('a monthly limit of 1 allows one day in a month, and the day count of the request is the one that is checked', async () => {
      const one = (await ask({ max_days_per_month: 1 }, { end_date: MONDAY })).body;
      expect(one.errors).toEqual({});
      const two = (await ask({ max_days_per_month: 1 })).body;
      expect(two.errors.start_date).toMatch(/allows at most 1 day a month\. .+: 0 days already taken or waiting, 2 days asked\./);
    });

    it('a request that crosses into another month is checked month by month', async () => {
      // The last day of this month is not a weekend: pick the Friday before it so the request runs Friday to Tuesday over a month end.
      let friday = addDays(MONDAY, -3);
      while (friday.slice(0, 7) === addDays(friday, 3).slice(0, 7)) friday = addDays(friday, 7);
      const monday = addDays(friday, 3);
      const res = await ask({ max_days_per_month: 1 }, { start_date: friday, end_date: addDays(monday, 1) });
      // Friday is 1 day in its month; Monday and Tuesday are 2 days in the next month: over a limit of 1.
      expect(res.body.errors.start_date).toMatch(/at most 1 day a month/);
    });

    it('a type with no monthly limit does not look at other months', async () => {
      await ask({ max_days_per_month: null });
      expect(repo.ofTypeBetween).not.toHaveBeenCalled();
    });

    it('is open to one gender only: another gender, or one that is not set, is told so and nothing else is worked out', async () => {
      const women = (await ask({ eligible_gender: 'female' })).body;
      expect(women.errors).toEqual({});
      const men = (await ask({ eligible_gender: 'male' })).body;
      expect(men.errors.leave_type_id).toBe('Menstrual Leave is open to men only.');
      expect(men.days).toBe(0);
      repo.employeeContext.mockResolvedValue({ is_active: true, gender: null, date_joining: '2020-01-01', department_id: 1, job_position_id: 1, company_id: 1 });
      expect((await ask({ eligible_gender: 'female' })).body.errors.leave_type_id).toMatch(/no gender is set/);
    });

    it('can be taken only after the months of service the type asks for, counted from the joining date', async () => {
      repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: addDays(MONDAY, -30), department_id: 1, job_position_id: 1, company_id: 1 });
      const tooSoon = (await ask({ min_service_months: 3 })).body;
      expect(tooSoon.errors.leave_type_id).toMatch(/can be taken after 3 months of service: from /);
      repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: addDays(MONDAY, -200), department_id: 1, job_position_id: 1, company_id: 1 });
      expect((await ask({ min_service_months: 3 })).body.errors).toEqual({});
      repo.employeeContext.mockResolvedValue({ is_active: true, gender: 'Female', date_joining: null, department_id: 1, job_position_id: 1, company_id: 1 });
      expect((await ask({ min_service_months: 3 })).body.errors.leave_type_id).toMatch(/no joining date is set/);
    });

    it('must be asked for the notice period before it starts', async () => {
      const soon = (await ask({ min_notice_days: 30 })).body;
      expect(soon.errors.start_date).toBe('Menstrual Leave must be asked for at least 30 days before it starts.');
      expect((await ask({ min_notice_days: 5 })).body.errors).toEqual({});
    });

    it('refuses half days when the type does not allow them, for the start and the end part', async () => {
      expect((await ask({ allow_half_day: false }, { start_breakdown: 'first_half' })).body.errors.start_date).toBe('Menstrual Leave does not allow half days.');
      expect((await ask({ allow_half_day: false }, { end_breakdown: 'second_half' })).body.errors.start_date).toBe('Menstrual Leave does not allow half days.');
      expect((await ask({ allow_half_day: false })).body.errors).toEqual({});
      expect((await ask({ allow_half_day: true }, { start_breakdown: 'first_half' })).body.errors).toEqual({});
    });

    it('needs an attachment on save when the request is longer than the type says, but not for a shorter one', async () => {
      types.findById.mockResolvedValue({ ...TYPE, name: 'Sick Leave', attachment_after_days: 1 } as never);
      const agent = await signedIn(...ALL_KEYS);
      const longer = await agent.post('/api/leave/my-requests').field('data', JSON.stringify(body()));
      expect(longer.status).toBe(422);
      expect(longer.body.errors.attachment).toBe('Sick Leave needs an attachment for more than 1 day');
      expect(repo.insert).not.toHaveBeenCalled();
      repo.insert.mockResolvedValue(50);
      repo.findById.mockResolvedValue(ROW);
      const shorter = await agent.post('/api/leave/my-requests').field('data', JSON.stringify(body({ end_date: MONDAY })));
      expect(shorter.status).toBe(201);
    });
  });

  it('keeps to the longest request of the leave type', async () => {
    types.findById.mockResolvedValue({ ...TYPE, max_days_per_request: 1 } as never);
    expect((await preview(await signedIn(...ALL_KEYS))).body.errors.end_date).toMatch(/allows at most 1 day in one request/);
  });

  it('refuses a restricted period, unless the leave type is allowed in it', async () => {
    repo.restrictedPeriods.mockResolvedValue([{ id: 1, title: 'Year end freeze', start_date: MONDAY, end_date: addDays(MONDAY, 5), allowed_leave_type_ids: [] }]);
    expect((await preview(await signedIn(...ALL_KEYS))).body.errors.start_date).toMatch(/Year end freeze/);
    repo.restrictedPeriods.mockResolvedValue([{ id: 1, title: 'Year end freeze', start_date: MONDAY, end_date: addDays(MONDAY, 5), allowed_leave_type_ids: [2] }]);
    expect((await preview(await signedIn(...ALL_KEYS))).body.errors).toEqual({});
  });

  it('refuses leave that overlaps the employee’s own, but not a morning and an afternoon of one day', async () => {
    repo.occupied.mockResolvedValue([{ id: 7, start_date: MONDAY, end_date: MONDAY, start_breakdown: 'full', end_breakdown: 'full', leave_type_name: 'Sick Leave' }]);
    expect((await preview(await signedIn(...ALL_KEYS))).body.errors.start_date).toMatch(/^You already have Sick Leave from \d{1,2} [A-Z][a-z]{2} \d{4} to \d{1,2} [A-Z][a-z]{2} \d{4}$/);
    repo.occupied.mockResolvedValue([{ id: 7, start_date: MONDAY, end_date: MONDAY, start_breakdown: 'first_half', end_breakdown: 'first_half', leave_type_name: 'Sick Leave' }]);
    const afternoon = await preview(await signedIn(...ALL_KEYS), { end_date: MONDAY, start_breakdown: 'second_half' });
    expect(afternoon.body.errors).toEqual({});
  });

  it('names the numbers when the balance is short, and holds back the days of waiting requests', async () => {
    repo.balanceOf.mockResolvedValue({ id: 1, total_days: 4, used_days: 1 });
    repo.waitingDays.mockResolvedValue(1);
    const res = await preview(await signedIn(...ALL_KEYS), { end_date: addDays(MONDAY, 3) });
    expect(res.body.available_days).toBe(2);
    expect(res.body.errors.leave_type_id).toBe('You have 2 days left, you asked for 4 days');
  });

  it('asks HR to assign a balance when the employee has none', async () => {
    repo.balanceOf.mockResolvedValue(undefined);
    expect((await preview(await signedIn(...ALL_KEYS))).body.errors.leave_type_id).toMatch(/no Annual Leave balance yet/);
  });

  it('a leave type without a yearly limit (unpaid) needs no balance', async () => {
    types.findById.mockResolvedValue({ ...TYPE, total_days: 0 } as never);
    repo.balanceOf.mockResolvedValue(undefined);
    expect((await preview(await signedIn(...ALL_KEYS))).body).toEqual({ days: 2, available_days: null, errors: {} });
  });

  it('refuses an archived leave type', async () => {
    types.findById.mockResolvedValue({ ...TYPE, is_active: false } as never);
    expect((await preview(await signedIn(...ALL_KEYS))).body.errors.leave_type_id).toMatch(/archived/);
  });

  it('allows a few days back but not more, and not further than a year ahead', async () => {
    const agent = await signedIn(...ALL_KEYS);
    expect((await preview(agent, { start_date: addDays(today, -3), end_date: addDays(today, -3) })).body.errors.start_date).toBeUndefined();
    expect((await preview(agent, { start_date: addDays(today, -30), end_date: addDays(today, -29) })).body.errors.start_date).toMatch(/up to 7 days ago/);
    expect((await preview(agent, { start_date: addDays(today, 400), end_date: addDays(today, 401) })).body.errors.end_date).toMatch(/up to a year ahead/);
  });
});

describe('applying', () => {
  it('saves a waiting request and does not touch the balance', async () => {
    const res = await (await signedIn(...ALL_KEYS)).post('/api/leave/my-requests').field('data', JSON.stringify(body()));
    expect(res.status).toBe(201);
    expect(repo.insert).toHaveBeenCalledWith(expect.objectContaining({ employee_id: 9, leave_type_id: 2, days: 2, status: 'requested', decided_by: null }), expect.anything());
    expect(repo.deduct).not.toHaveBeenCalled();
    expect(repo.lockBalance).toHaveBeenCalled();
  });

  it('a leave type that needs no approval is approved at once and takes its days', async () => {
    types.findById.mockResolvedValue({ ...TYPE, require_approval: false } as never);
    await (await signedIn(...ALL_KEYS)).post('/api/leave/my-requests').field('data', JSON.stringify(body()));
    expect(repo.insert).toHaveBeenCalledWith(expect.objectContaining({ status: 'approved', decision_reason: 'Approved automatically' }), expect.anything());
    expect(repo.deduct).toHaveBeenCalledWith(expect.objectContaining({ id: 50, days: 2, leave_type_id: 2 }), 5, expect.anything());
  });

  it('shows the problems under their fields and saves nothing', async () => {
    repo.balanceOf.mockResolvedValue({ id: 1, total_days: 1, used_days: 0 });
    const res = await (await signedIn(...ALL_KEYS)).post('/api/leave/my-requests').field('data', JSON.stringify(body()));
    expect(res.status).toBe(422);
    expect(res.body.errors.leave_type_id).toBe('You have 1 day left, you asked for 2 days');
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it('needs a reason, a real date and an end date that is not before the start', async () => {
    const agent = await signedIn(...ALL_KEYS);
    expect((await agent.post('/api/leave/my-requests').field('data', JSON.stringify(body({ description: '  ' })))).body.errors.description).toBeDefined();
    expect((await agent.post('/api/leave/my-requests').field('data', JSON.stringify(body({ start_date: '2027-02-30' })))).status).toBe(422);
    expect((await agent.post('/api/leave/my-requests').field('data', JSON.stringify(body({ end_date: addDays(MONDAY, -1) })))).body.errors.end_date).toBeDefined();
  });

  it('asks for the attachment a leave type requires', async () => {
    types.findById.mockResolvedValue({ ...TYPE, name: 'Sick Leave', require_attachment: true } as never);
    const res = await (await signedIn(...ALL_KEYS)).post('/api/leave/my-requests').field('data', JSON.stringify(body()));
    expect(res.status).toBe(422);
    expect(res.body.errors.attachment).toBe('Sick Leave needs an attachment');
  });

  it('refuses a form that is not JSON', async () => {
    expect((await (await signedIn(...ALL_KEYS)).post('/api/leave/my-requests').field('data', 'not json')).status).toBe(400);
  });
});

describe('changing a request', () => {
  it('a waiting request is checked again and stays waiting', async () => {
    const res = await (await signedIn(...ALL_KEYS)).put('/api/leave/my-requests/50').field('data', JSON.stringify(body({ description: 'Changed' })));
    expect(res.status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ description: 'Changed', status: 'requested', decided_at: null }), expect.anything());
    expect(repo.occupied).toHaveBeenCalledWith(9, expect.anything(), expect.anything(), 50, expect.anything());
  });

  it('a request that is approved, rejected or cancelled is final: it cannot be changed', async () => {
    const agent = await signedIn(...ALL_KEYS);
    for (const status of ['approved', 'rejected', 'cancelled'] as const) {
      repo.findById.mockResolvedValue({ ...ROW, status });
      const res = await agent.put('/api/leave/my-requests/50').field('data', JSON.stringify(body()));
      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/still waiting/);
    }
    expect(repo.update).not.toHaveBeenCalled();
  });
});

describe('cancelling and deleting', () => {
  it('cancels a waiting request without moving the balance', async () => {
    const res = await (await signedIn(...ALL_KEYS)).post('/api/leave/my-requests/50/cancel');
    expect(res.status).toBe(200);
    expect(repo.update).toHaveBeenCalledWith(50, expect.objectContaining({ status: 'cancelled' }), expect.anything());
    expect(repo.refund).not.toHaveBeenCalled();
  });

  it('approved leave cannot be cancelled by the employee, before or after it starts: the manager or HR rejects it', async () => {
    const agent = await signedIn(...ALL_KEYS);
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' });
    repo.lockStatus.mockResolvedValue('approved');
    const before = await agent.post('/api/leave/my-requests/50/cancel');
    expect(before.status).toBe(409);
    expect(before.body.message).toMatch(/Ask your manager or HR to reject it before it starts/);
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved', start_date: today });
    expect((await agent.post('/api/leave/my-requests/50/cancel')).status).toBe(409);
    expect(repo.refund).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('shows no Cancel button on approved leave', async () => {
    repo.findById.mockResolvedValue({ ...ROW, status: 'approved' });
    const res = await (await signedIn(...ALL_KEYS)).get('/api/leave/my-requests/50');
    expect(res.body.can).toEqual({ edit: false, cancel: false, delete: false });
  });

  it('a closed request cannot be cancelled again, and a double click loses to the lock', async () => {
    const agent = await signedIn(...ALL_KEYS);
    repo.findById.mockResolvedValue({ ...ROW, status: 'rejected' });
    expect((await agent.post('/api/leave/my-requests/50/cancel')).status).toBe(409);
    repo.findById.mockResolvedValue(ROW);
    repo.lockStatus.mockResolvedValue('cancelled');
    expect((await agent.post('/api/leave/my-requests/50/cancel')).status).toBe(409);
    expect(repo.refund).not.toHaveBeenCalled();
  });

  it('deletes a request only while it waits: never once it is approved, rejected or cancelled', async () => {
    const agent = await signedIn(...ALL_KEYS);
    repo.findById.mockResolvedValue({ ...ROW, status: 'requested' });
    expect((await agent.delete('/api/leave/my-requests/50')).status).toBe(200);
    expect(repo.remove).toHaveBeenCalledTimes(1);
    for (const status of ['approved', 'rejected', 'cancelled'] as const) {
      repo.findById.mockResolvedValue({ ...ROW, status });
      expect((await agent.delete('/api/leave/my-requests/50')).status).toBe(409);
    }
    expect(repo.remove).toHaveBeenCalledTimes(1);
  });

  it('the row offers Edit and Delete only while the request waits', async () => {
    const agent = await signedIn(...ALL_KEYS);
    const flags = async (status: 'requested' | 'approved' | 'rejected' | 'cancelled') => {
      repo.list.mockResolvedValue({ rows: [{ ...ROW, status }], total: 1 });
      const { edit, delete: remove } = (await agent.get('/api/leave/my-requests')).body.data[0].can;
      return { edit, delete: remove };
    };
    expect(await flags('requested')).toEqual({ edit: true, delete: true });
    for (const status of ['approved', 'rejected', 'cancelled'] as const) expect(await flags(status)).toEqual({ edit: false, delete: false });
  });

  it('the row says what may be done: an approved leave that has started has no cancel, and no delete', async () => {
    repo.list.mockResolvedValue({ rows: [{ ...ROW, status: 'approved', start_date: today }], total: 1 });
    expect((await (await signedIn(...ALL_KEYS)).get('/api/leave/my-requests')).body.data[0].can).toEqual({ edit: false, cancel: false, delete: false });
  });
});
