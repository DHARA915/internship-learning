import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { shiftRosterRepository } from '../../../../src/repositories/employee/employee.shiftRoster.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.shiftRoster.repository.js', () => ({
  shiftRosterRepository: {
    employees: vi.fn(), requests: vi.fn(async () => []), rotations: vi.fn(async () => []), overrides: vi.fn(async () => []),
    shifts: vi.fn(async () => []), schedules: vi.fn(async () => []), inScope: vi.fn(async (ids: number[]) => new Set(ids)), employee: vi.fn(),
    shiftExists: vi.fn(async () => true), setEntries: vi.fn(), clearEntries: vi.fn(async () => 1), editable: vi.fn(async () => []),
  },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(shiftRosterRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...actions: string[]) => actions.map((action) => ({ role_id: 4, key: `employee.shift_roster.${action}`, scope }));
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

// 2026-12-07 is a Monday.
const WEEK = 'date_from=2026-12-07&date_to=2026-12-13';
const EMP = { id: 11, name: 'Priya', badge_id: 'B11', photo_url: null, is_active: true, department: 'HR', job_position: null, shift_id: 1 };
const SCHEDULE = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map((day) => ({ shift_id: 1, day, start_time: '09:00', end_time: '18:00' }));

describe('/api/shift-roster', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.expand.mockResolvedValue({ roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
    repo.employees.mockResolvedValue({ rows: [EMP], total: 1 });
    repo.shifts.mockResolvedValue([{ id: 1, name: 'Regular Shift' }, { id: 2, name: 'Night Shift' }]);
    repo.schedules.mockResolvedValue(SCHEDULE);
    repo.requests.mockResolvedValue([]); repo.rotations.mockResolvedValue([]); repo.overrides.mockResolvedValue([]);
    repo.employee.mockResolvedValue({ id: 11, name: 'Priya', is_active: true });
    repo.shiftExists.mockResolvedValue(true);
    repo.inScope.mockImplementation(async (ids: number[]) => new Set(ids));
  });

  const cells = async (agent: Awaited<ReturnType<typeof signedIn>>) => (await agent.get(`/api/shift-roster?${WEEK}`)).body.rows[0].cells;

  it('shows the regular shift on working days and OFF on days the shift has no schedule', async () => {
    const item = await cells(await signedIn());
    expect(item).toHaveLength(7);
    expect(item[0]).toMatchObject({ date: '2026-12-07', shift_name: 'Regular Shift', off: false, source: 'regular', start_time: '09:00' });
    expect(item[5]).toMatchObject({ date: '2026-12-12', shift_name: null, off: true });
  });

  it('a roster change beats an approved request, which beats the rotation, which beats the regular shift', async () => {
    repo.rotations.mockResolvedValue([{ employee_id: 11, start_date: '2026-12-07', based_on: 'after', rotate_after_days: 1, rotate_every: null, archived_on: null, steps: [2, 1] }]);
    let currentItem = await cells(await signedIn());
    expect(currentItem.slice(0, 3).map((item: { source: string }) => item.source)).toEqual(['rotation', 'rotation', 'rotation']);
    expect([currentItem[0].shift_name, currentItem[1].shift_name]).toEqual(['Night Shift', 'Regular Shift']); // step 0 on the start day, then the next
    repo.requests.mockResolvedValue([{ employee_id: 11, reallocate_to: null, shift_id: 2, previous_shift_id: 1, requested_date: '2026-12-08', requested_till: '2026-12-08', is_permanent: false }]);
    currentItem = await cells(await signedIn());
    expect(currentItem[1]).toMatchObject({ source: 'request', shift_name: 'Night Shift' });
    repo.overrides.mockResolvedValue([{ employee_id: 11, roster_date: '2026-12-08', shift_id: null }]);
    currentItem = await cells(await signedIn());
    expect(currentItem[1]).toMatchObject({ source: 'roster', off: true });
  });

  it('range rules: at most 31 days, to after from', async () => {
    const agent = await signedIn();
    expect((await agent.get('/api/shift-roster?date_from=2026-12-10&date_to=2026-12-01')).body.errors.date_to).toMatch(/on or after/);
    expect((await agent.get('/api/shift-roster?date_from=2026-12-01&date_to=2027-02-01')).body.errors.date_to).toMatch(/at most 31/);
  });

  it('edit: today and later only, with a message under the date; clear removes the override', async () => {
    const agent = await signedIn();
    const past = await agent.put('/api/shift-roster/entries').send({ employee_id: 11, date_from: '2000-01-01', shift_id: 2 });
    expect(past.status).toBe(422);
    expect(past.body.errors.date_from).toMatch(/has passed/);
    expect(repo.setEntries).not.toHaveBeenCalled();
    const response = await agent.put('/api/shift-roster/entries').send({ employee_id: 11, date_from: '2099-01-01', date_to: '2099-01-03', shift_id: 2 });
    expect(response.body).toEqual({ updated: 3 });
    expect(repo.setEntries).toHaveBeenCalledWith(11, ['2099-01-01', '2099-01-02', '2099-01-03'], 2, 5);
    expect((await agent.put('/api/shift-roster/entries').send({ employee_id: 11, date_from: '2099-01-01', shift_id: null })).body).toEqual({ updated: 1 });
    expect(repo.setEntries).toHaveBeenLastCalledWith(11, ['2099-01-01'], null, 5);
    await agent.put('/api/shift-roster/entries').send({ employee_id: 11, date_from: '2099-01-01', clear: true });
    expect(repo.clearEntries).toHaveBeenCalledWith(11, ['2099-01-01']);
    repo.shiftExists.mockResolvedValue(false);
    expect((await agent.put('/api/shift-roster/entries').send({ employee_id: 11, date_from: '2099-01-01', shift_id: 9 })).body.errors.shift_id).toMatch(/no longer exists/);
  });

  it('your own days are not editable for you (set by someone above), except for Super Admin', async () => {
    repo.employees.mockResolvedValue({ rows: [{ ...EMP, id: 9 }, EMP], total: 2 });
    const manager = await signedIn(grants('direct_reports', 'view', 'edit')); // employee 9
    expect((await manager.get(`/api/shift-roster?${WEEK}`)).body.editable_ids).toEqual([11]);
    repo.employee.mockResolvedValue({ id: 9, name: 'Hannah', is_active: true });
    const res = await manager.put('/api/shift-roster/entries').send({ employee_id: 9, date_from: '2099-01-01', shift_id: 2 });
    expect(res.status).toBe(422);
    expect(res.body.errors.employee_id).toMatch(/own roster/);
    expect(repo.setEntries).not.toHaveBeenCalled();
    expect((await (await signedIn()).put('/api/shift-roster/entries').send({ employee_id: 9, date_from: '2099-01-01', shift_id: 2 })).status).toBe(200);
  });

  it('export can be limited to the selected employees', async () => {
    const testAgent = await signedIn(grants('all', 'view', 'export'));
    await testAgent.get(`/api/shift-roster/export?${WEEK}&ids=11,12`);
    expect(repo.employees).toHaveBeenLastCalledWith(expect.objectContaining({ ids: '11,12' }), expect.anything());
  });

  it('roles: employees view their own only and cannot edit; a manager may edit; export needs its own grant', async () => {
    const employee = await signedIn(grants('own', 'view'));
    expect((await employee.get(`/api/shift-roster?${WEEK}`)).body.editable_ids).toEqual([]);
    expect((await employee.put('/api/shift-roster/entries').send({ employee_id: 9, date_from: '2099-01-01', shift_id: 2 })).status).toBe(403);
    expect((await employee.get(`/api/shift-roster/export?${WEEK}`)).status).toBe(403);
    const manager = await signedIn(grants('direct_reports', 'view', 'edit'));
    expect((await manager.get(`/api/shift-roster?${WEEK}`)).body.editable_ids).toEqual([11]);
    expect((await manager.put('/api/shift-roster/entries').send({ employee_id: 11, date_from: '2099-01-01', shift_id: 2 })).status).toBe(200);
    const testAgent = await signedIn(grants('all', 'view', 'edit', 'export'));
    const csv = await testAgent.get(`/api/shift-roster/export?${WEEK}`);
    expect(csv.status).toBe(200);
    expect(csv.text).toMatch(/Employee,Badge ID,Department,2026-12-07/);
    expect(csv.text).toMatch(/Priya,B11,HR,Regular Shift/);
    expect(csv.text).toMatch(/OFF/);
  });
});
