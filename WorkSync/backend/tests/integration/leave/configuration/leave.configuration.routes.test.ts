import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { leaveTypeRepository } from '../../../../src/repositories/leave/leave.leaveType.repository.js';
import { holidayRepository } from '../../../../src/repositories/leave/leave.holiday.repository.js';
import { companyLeaveRepository } from '../../../../src/repositories/leave/leave.companyLeave.repository.js';
import { restrictedPeriodRepository } from '../../../../src/repositories/leave/leave.restrictedPeriod.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/leave/leave.leaveType.repository.js', () => ({
  leaveTypeRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), create: vi.fn(), update: vi.fn(), setActive: vi.fn(), remove: vi.fn(), usage: vi.fn(), restrictedPeriodTitles: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.holiday.repository.js', () => ({
  holidayRepository: { list: vi.fn(), findById: vi.fn(), nameTaken: vi.fn(), missing: vi.fn(), save: vi.fn(), remove: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.companyLeave.repository.js', () => ({
  companyLeaveRepository: { list: vi.fn(), findById: vi.fn(), exists: vi.fn(), companyExists: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('../../../../src/repositories/leave/leave.restrictedPeriod.repository.js', () => ({
  restrictedPeriodRepository: { list: vi.fn(), findById: vi.fn(), missing: vi.fn(), save: vi.fn(), remove: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const types = vi.mocked(leaveTypeRepository);
const holidays = vi.mocked(holidayRepository);
const weeklyOffs = vi.mocked(companyLeaveRepository);
const periods = vi.mocked(restrictedPeriodRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
/** Signs in as someone holding exactly these keys (none given = Super Admin). */
async function signedIn(...keys: string[]) {
  const user = adminUser({ id: 5, username: 'daniel', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(keys.length
    ? { roles: [ROLE], grants: keys.map((key) => ({ role_id: 4, key, scope: 'all' })), fields: [] }
    : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'daniel', password: 'admin' });
  return agent;
}

const LEAVE_TYPE = {
  id: 1, name: 'Annual Leave', payment: 'paid' as const, total_days: 20, require_approval: true, require_attachment: false, exclude_company_leaves: true, exclude_holidays: true,
  max_days_per_request: null, reset_period: 'yearly' as const, reset_month: 1, reset_day: 1, carryforward: 'none' as const, carryforward_max: null, carryforward_expire_months: null,
  description: null, is_active: true, created_at: '2026-12-01', updated_at: '2026-12-01',
  max_days_per_month: null, allow_half_day: true, min_notice_days: 0, eligible_gender: 'all' as const, min_service_months: 0, attachment_after_days: null,
};
const HOLIDAY = { id: 3, name: 'Labour Day', start_date: '2027-05-01', end_date: '2027-05-01', is_recurring: true, is_for_all: true, company_id: null, company_name: null, description: null, days: 1, audience_count: 0, department_ids: [], job_position_ids: [], employee_ids: [] };
const PERIOD = { id: 5, title: 'Year end freeze', start_date: '2026-12-20', end_date: '2026-12-31', description: null, department_ids: [], job_position_ids: [], allowed_leave_type_ids: [], department_names: [], job_position_names: [], allowed_leave_type_names: [] };

beforeEach(() => {
  vi.clearAllMocks();
  types.list.mockResolvedValue([{ ...LEAVE_TYPE, balance_count: 29, request_count: 14 }]);
  types.findById.mockResolvedValue(LEAVE_TYPE);
  types.usage.mockResolvedValue({ balances: 0, requests: 0 });
  types.restrictedPeriodTitles.mockResolvedValue([]);
  types.nameTaken.mockResolvedValue(false);
  types.create.mockResolvedValue(1);
  holidays.list.mockResolvedValue([HOLIDAY]);
  holidays.findById.mockResolvedValue(HOLIDAY);
  holidays.nameTaken.mockResolvedValue(false);
  holidays.missing.mockResolvedValue([]);
  holidays.save.mockResolvedValue(3);
  weeklyOffs.list.mockResolvedValue([{ id: 1, weekday: 7, week_of_month: null, company_id: null, company_name: null }]);
  weeklyOffs.findById.mockResolvedValue({ id: 1, weekday: 7, week_of_month: null, company_id: null, company_name: null });
  weeklyOffs.exists.mockResolvedValue(false);
  weeklyOffs.companyExists.mockResolvedValue(true);
  weeklyOffs.create.mockResolvedValue(1);
  periods.list.mockResolvedValue([PERIOD]);
  periods.findById.mockResolvedValue(PERIOD);
  periods.missing.mockResolvedValue([]);
  periods.save.mockResolvedValue(5);
});

/** [resource path, permission feature, a valid body] */
const RESOURCES: [string, string, object][] = [
  ['/api/leave/leave-types', 'leave_type', { name: 'Study Leave', payment: 'paid', total_days: 5 }],
  ['/api/leave/holidays', 'holiday', { name: 'Founders Day', start_date: '2027-03-01', end_date: '2027-03-01' }],
  ['/api/leave/company-leaves', 'company_leave', { weekday: 6, week_of_month: 2 }],
  ['/api/leave/restricted-periods', 'restricted_period', { title: 'Audit week', start_date: '2027-03-01', end_date: '2027-03-05' }],
];

describe.each(RESOURCES)('%s: access', (path, feature, body) => {
  it('refuses everyone without the view key', async () => {
    const agent = await signedIn('leave.leave_type.view'.replace('leave_type', feature === 'leave_type' ? 'holiday' : 'leave_type'));
    expect((await agent.get(path)).status).toBe(403);
  });
  it('lets a viewer read but not create, edit or delete', async () => {
    const agent = await signedIn(`leave.${feature}.view`);
    expect((await agent.get(path)).status).toBe(200);
    expect((await agent.post(path).send(body)).status).toBe(403);
    expect((await agent.put(`${path}/1`).send(body)).status).toBe(403);
    expect((await agent.delete(`${path}/1`)).status).toBe(403);
  });
  it('each action has its own key', async () => {
    expect((await (await signedIn(`leave.${feature}.create`)).post(path).send(body)).status).toBe(201);
    expect((await (await signedIn(`leave.${feature}.edit`)).put(`${path}/1`).send(body)).status).toBe(200);
    expect((await (await signedIn(`leave.${feature}.delete`)).delete(`${path}/1`)).status).toBe(200);
  });
  it('Super Admin can do everything', async () => {
    const agent = await signedIn();
    expect((await agent.get(path)).status).toBe(200);
    expect((await agent.post(path).send(body)).status).toBe(201);
  });
});

describe('Leave Types', () => {
  it('rejects a duplicate name under the field (ignoring case)', async () => {
    types.nameTaken.mockResolvedValue(true);
    const res = await (await signedIn()).post('/api/leave/leave-types').send({ name: 'annual leave', total_days: 20 });
    expect(res.status).toBe(422);
    expect(res.body.errors.name).toBe('A leave type with this name already exists');
  });
  it('asks for what the chosen options need and clears what does not apply', async () => {
    const agent = await signedIn();
    const needs = await agent.post('/api/leave/leave-types').send({ name: 'X', carryforward: 'carry_expire' });
    expect(needs.body.errors).toMatchObject({ carryforward_max: expect.any(String), carryforward_expire_months: expect.any(String) });
    await agent.post('/api/leave/leave-types').send({ name: 'W', reset_period: 'yearly' });
    expect(types.create).toHaveBeenLastCalledWith(expect.objectContaining({ reset_month: 1, reset_day: 1 }), 5);
    await agent.post('/api/leave/leave-types').send({ name: 'Y', reset_period: 'none', reset_month: 4, reset_day: 4, carryforward: 'none', carryforward_max: 3 });
    expect(types.create).toHaveBeenLastCalledWith(expect.objectContaining({ reset_month: null, reset_day: null, carryforward_max: null, carryforward_expire_months: null }), 5);
  });
  it('accepts whole and half days only, and never more than a year', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/leave/leave-types').send({ name: 'Z', total_days: 1.3 })).status).toBe(422);
    expect((await agent.post('/api/leave/leave-types').send({ name: 'Z', total_days: 400 })).status).toBe(422);
    expect((await agent.post('/api/leave/leave-types').send({ name: 'Z', total_days: 1.5 })).status).toBe(201);
  });
  it('saves a policy like "Menstrual Leave: 12 a year, 1 a month, women only" with every rule on the type', async () => {
    const agent = await signedIn();
    const res = await agent.post('/api/leave/leave-types').send({
      name: 'Menstrual Leave', total_days: 12, max_days_per_month: 1, eligible_gender: 'female', allow_half_day: false, min_notice_days: 0, min_service_months: 3, attachment_after_days: 2,
    });
    expect(res.status).toBe(201);
    expect(types.create).toHaveBeenLastCalledWith(expect.objectContaining({ total_days: 12, max_days_per_month: 1, eligible_gender: 'female', allow_half_day: false, min_service_months: 3, attachment_after_days: 2 }), 5);
  });
  it('keeps today\'s behaviour for a type that sets none of the new rules', async () => {
    await (await signedIn()).post('/api/leave/leave-types').send({ name: 'Plain', total_days: 5 });
    expect(types.create).toHaveBeenLastCalledWith(expect.objectContaining({ max_days_per_month: null, allow_half_day: false, min_notice_days: 0, eligible_gender: 'all', min_service_months: 0, attachment_after_days: null }), 5);
  });
  it('refuses a monthly limit that does not fit: zero, more than a month, or more than the days per year', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/leave/leave-types').send({ name: 'M', total_days: 12, max_days_per_month: 0 })).body.errors.max_days_per_month).toMatch(/at least half a day/);
    expect((await agent.post('/api/leave/leave-types').send({ name: 'M', total_days: 0, max_days_per_month: 32 })).body.errors.max_days_per_month).toBe('A month has at most 31 days');
    expect((await agent.post('/api/leave/leave-types').send({ name: 'M', total_days: 12, max_days_per_month: 13 })).body.errors.max_days_per_month).toBe('Days per month cannot be more than days per year');
    expect((await agent.post('/api/leave/leave-types').send({ name: 'M', total_days: 0, max_days_per_month: 2 })).status).toBe(201);
  });
  it('refuses a gender, notice or service value that is not one of the choices', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/leave/leave-types').send({ name: 'G', eligible_gender: 'other' })).body.errors.eligible_gender).toBeTruthy();
    expect((await agent.post('/api/leave/leave-types').send({ name: 'N', min_notice_days: -1 })).body.errors.min_notice_days).toBeTruthy();
    expect((await agent.post('/api/leave/leave-types').send({ name: 'N', min_notice_days: 400 })).body.errors.min_notice_days).toBeTruthy();
    expect((await agent.post('/api/leave/leave-types').send({ name: 'S', min_service_months: 121 })).body.errors.min_service_months).toBeTruthy();
  });
  it('a type that always needs an attachment keeps no "longer than" rule', async () => {
    await (await signedIn()).post('/api/leave/leave-types').send({ name: 'Cert', require_attachment: true, attachment_after_days: 3 });
    expect(types.create).toHaveBeenLastCalledWith(expect.objectContaining({ require_attachment: true, attachment_after_days: null }), 5);
  });
  it('reports the restricted periods that still allow it, for the delete-confirmation dialog', async () => {
    expect((await (await signedIn('leave.leave_type.view')).get('/api/leave/leave-types/1/usage')).status).toBe(403);
    const agent = await signedIn('leave.leave_type.delete');
    const empty = await agent.get('/api/leave/leave-types/1/usage');
    expect(empty.body).toEqual({ record_label: LEAVE_TYPE.name, blocked: [], related: [{ key: 'restricted_periods', label: 'Restricted Periods', count: 0, items: [] }] });
    types.restrictedPeriodTitles.mockResolvedValueOnce(['Year end freeze']);
    const found = await agent.get('/api/leave/leave-types/1/usage');
    expect(found.body.related).toEqual([{ key: 'restricted_periods', label: 'Restricted Periods', count: 1, items: [{ label: 'Year end freeze' }] }]);
    types.findById.mockResolvedValueOnce(undefined);
    expect((await agent.get('/api/leave/leave-types/1/usage')).status).toBe(404);
  });
  it('refuses to delete a type that is in use, says what uses it and points to archiving', async () => {
    types.usage.mockResolvedValue({ balances: 29, requests: 1 });
    const res = await (await signedIn()).delete('/api/leave/leave-types/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe(`${LEAVE_TYPE.name} is already in use (29 employee balances and 1 leave request), so it can't be deleted. Make it inactive instead: nobody can choose it for new leave and the history stays.`);
    expect(types.remove).not.toHaveBeenCalled();
  });
  it('deletes a type nothing uses', async () => {
    expect((await (await signedIn()).delete('/api/leave/leave-types/1')).status).toBe(200);
    expect(types.remove).toHaveBeenCalledWith(1);
  });
  it('the list says how many balances and requests use each type, so making one inactive can name them', async () => {
    const res = await (await signedIn('leave.leave_type.view')).get('/api/leave/leave-types');
    expect(res.body.data[0]).toMatchObject({ balance_count: 29, request_count: 14 });
  });

  it('archive needs the edit key and keeps the type', async () => {
    const res = await (await signedIn('leave.leave_type.edit')).patch('/api/leave/leave-types/1/active').send({ is_active: false });
    expect(res.status).toBe(200);
    expect(types.setActive).toHaveBeenCalledWith(1, false, 5);
    expect(types.remove).not.toHaveBeenCalled();
  });
  it('answers 404 for a missing type', async () => {
    types.findById.mockResolvedValue(undefined);
    expect((await (await signedIn()).get('/api/leave/leave-types/99')).status).toBe(404);
  });
});

describe('Holidays', () => {
  it('needs an end date that is not before the start', async () => {
    const res = await (await signedIn()).post('/api/leave/holidays').send({ name: 'Bad', start_date: '2027-03-05', end_date: '2027-03-01' });
    expect(res.status).toBe(422);
    expect(res.body.errors.end_date).toBeDefined();
  });
  it('refuses an impossible date', async () => {
    expect((await (await signedIn()).post('/api/leave/holidays').send({ name: 'Bad', start_date: '2027-02-30', end_date: '2027-02-30' })).status).toBe(422);
  });
  it('a holiday not for everyone needs an audience, and an audience is dropped when it is for everyone', async () => {
    const agent = await signedIn();
    const none = await agent.post('/api/leave/holidays').send({ name: 'Team day', start_date: '2027-03-01', end_date: '2027-03-01', is_for_all: false });
    expect(none.body.errors.department_ids).toBeDefined();
    await agent.post('/api/leave/holidays').send({ name: 'All day', start_date: '2027-03-01', end_date: '2027-03-01', is_for_all: true, department_ids: [1] });
    expect(holidays.save).toHaveBeenLastCalledWith(expect.objectContaining({ department_ids: [] }), 5);
  });
  it('reports a chosen department that no longer exists', async () => {
    holidays.missing.mockImplementation(async (table) => (table === 'departments' ? [9] : []));
    const res = await (await signedIn()).post('/api/leave/holidays').send({ name: 'Team day', start_date: '2027-03-01', end_date: '2027-03-01', is_for_all: false, department_ids: [9] });
    expect(res.status).toBe(422);
    expect(res.body.errors.department_ids).toBeDefined();
  });
  it('rejects the same name on the same start date', async () => {
    holidays.nameTaken.mockResolvedValue(true);
    expect((await (await signedIn()).post('/api/leave/holidays').send({ name: 'Labour Day', start_date: '2027-05-01', end_date: '2027-05-01' })).status).toBe(422);
  });
  it('reports who a holiday applies to, for the delete-confirmation dialog', async () => {
    expect((await (await signedIn('leave.holiday.view')).get('/api/leave/holidays/3/usage')).status).toBe(403);
    const agent = await signedIn('leave.holiday.delete');
    const everyone = await agent.get('/api/leave/holidays/3/usage');
    expect(everyone.body).toEqual({ record_label: 'Labour Day', blocked: [], related: [{ key: 'audience', label: 'Audience', count: 0 }] });
    holidays.findById.mockResolvedValueOnce({ ...HOLIDAY, is_for_all: false, department_ids: [1, 2], job_position_ids: [], employee_ids: [9] });
    const scoped = await agent.get('/api/leave/holidays/3/usage');
    expect(scoped.body.related).toEqual([{ key: 'audience', label: 'Audience', count: 3 }]);
    holidays.findById.mockResolvedValueOnce(undefined);
    expect((await agent.get('/api/leave/holidays/3/usage')).status).toBe(404);
  });

  it('reports a restricted period\'s departments, positions and still-allowed leave types, for the delete-confirmation dialog', async () => {
    expect((await (await signedIn('leave.restricted_period.view')).get('/api/leave/restricted-periods/5/usage')).status).toBe(403);
    const agent = await signedIn('leave.restricted_period.delete');
    const empty = await agent.get('/api/leave/restricted-periods/5/usage');
    expect(empty.body).toEqual({
      record_label: 'Year end freeze', blocked: [],
      related: [
        { key: 'departments', label: 'Departments', count: 0, items: [] },
        { key: 'job_positions', label: 'Job Positions', count: 0, items: [] },
        { key: 'allowed_leave_types', label: 'Allowed Leave Types', count: 0, items: [] },
      ],
    });
    periods.findById.mockResolvedValueOnce({ ...PERIOD, department_names: ['Engineering'], job_position_names: [], allowed_leave_type_names: ['Sick Leave'] });
    const scoped = await agent.get('/api/leave/restricted-periods/5/usage');
    expect(scoped.body.related).toEqual([
      { key: 'departments', label: 'Departments', count: 1, items: [{ label: 'Engineering' }] },
      { key: 'job_positions', label: 'Job Positions', count: 0, items: [] },
      { key: 'allowed_leave_types', label: 'Allowed Leave Types', count: 1, items: [{ label: 'Sick Leave' }] },
    ]);
    periods.findById.mockResolvedValueOnce(undefined);
    expect((await agent.get('/api/leave/restricted-periods/5/usage')).status).toBe(404);
  });
});

describe('Company Leaves', () => {
  it('knows weekdays 1 to 7 and weeks 1 to 5 only', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/leave/company-leaves').send({ weekday: 0 })).status).toBe(422);
    expect((await agent.post('/api/leave/company-leaves').send({ weekday: 8 })).status).toBe(422);
    expect((await agent.post('/api/leave/company-leaves').send({ weekday: 6, week_of_month: 6 })).status).toBe(422);
    expect((await agent.post('/api/leave/company-leaves').send({ weekday: 6, week_of_month: 2 })).status).toBe(201);
  });
  it('refuses the same weekly off twice', async () => {
    weeklyOffs.exists.mockResolvedValue(true);
    const res = await (await signedIn()).post('/api/leave/company-leaves').send({ weekday: 7 });
    expect(res.status).toBe(422);
    expect(res.body.errors.weekday).toBe('This weekly off already exists');
  });
});

describe('Restricted Leave Periods', () => {
  it('needs an end date that is not before the start', async () => {
    const res = await (await signedIn()).post('/api/leave/restricted-periods').send({ title: 'Bad', start_date: '2027-03-05', end_date: '2027-03-01' });
    expect(res.status).toBe(422);
  });
  it('reports a chosen leave type that no longer exists', async () => {
    periods.missing.mockImplementation(async (table) => (table === 'leave_types' ? [9] : []));
    const res = await (await signedIn()).post('/api/leave/restricted-periods').send({ title: 'Audit', start_date: '2027-03-01', end_date: '2027-03-05', allowed_leave_type_ids: [9] });
    expect(res.status).toBe(422);
    expect(res.body.errors.allowed_leave_type_ids).toBeDefined();
  });
  it('de-duplicates the chosen departments', async () => {
    await (await signedIn()).post('/api/leave/restricted-periods').send({ title: 'Audit', start_date: '2027-03-01', end_date: '2027-03-05', department_ids: [2, 2, 3] });
    expect(periods.save).toHaveBeenLastCalledWith(expect.objectContaining({ department_ids: [2, 3] }), 5);
  });
});
