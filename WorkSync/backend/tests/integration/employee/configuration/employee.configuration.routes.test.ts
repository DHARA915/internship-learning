import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { configurationRepository } from '../../../../src/repositories/employee/employee.configuration.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.configuration.repository.js', () => {
  const steps: Record<string, unknown> = {
    'rotating-shifts': { table: 'rotating_shift_steps', parent: 'rotating_shift_id', ref: 'shift_id', refTable: 'shifts' },
  };
  return {
    configLabel: (text: string) => text,
    configSteps: (text: string) => steps[text],
    configurationRepository: {
      list: vi.fn(), findById: vi.fn(), findNames: vi.fn(), countExisting: vi.fn(), create: vi.fn(), update: vi.fn(),
      setSteps: vi.fn(), scheduledDays: vi.fn(async () => []), usage: vi.fn(async () => new Map()), remove: vi.fn(),
      transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback({})),
    },
  };
});

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(configurationRepository);

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

const SCHEDULE = { shift_id: 1, day: 'monday', start_time: '09:00', end_time: '18:00', minimum_working_hours: '08:00' };

describe('/api/configuration/:type', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
    repo.usage.mockResolvedValue(new Map());
    repo.countExisting.mockImplementation(async (_t: string, ids: number[]) => ids.length);
  });

  it('requires a session and a known list', async () => {
    expect((await request(createApp()).get('/api/configuration/shifts')).status).toBe(401);
    expect((await (await signedIn()).get('/api/configuration/planets')).status).toBe(404);
  });

  it('lists with search and order', async () => {
    repo.list.mockResolvedValue([{ id: 1, name: 'Morning Shift' }] as never);
    const res = await (await signedIn()).get('/api/configuration/shifts?search=mor&order=desc');
    expect(res.body.data).toEqual([{ id: 1, name: 'Morning Shift' }]);
    expect(repo.list).toHaveBeenCalledWith('shifts', { search: 'mor', order: 'desc' });
  });

  it('validates each list', async () => {
    const agent = await signedIn();
    expect((await agent.post('/api/configuration/shifts').send({ name: ' ', grace_minutes: 500 })).body.errors)
      .toMatchObject({ name: expect.stringMatching(/required/), grace_minutes: expect.any(String) });
    expect((await agent.post('/api/configuration/employee-tags').send({ name: 'VIP', color: 'red' })).body.errors.color).toBe('Choose a colour');
    expect((await agent.post('/api/configuration/disciplinary-action-types').send({ name: 'Note', action_type: 'warning', block_login: true })).body.errors.block_login)
      .toBe('A warning cannot block login');
    expect((await agent.post('/api/configuration/additional-info-fields').send({ name: 'Size', field_type: 'select', options: ['M'] })).body.errors.options)
      .toBe('A dropdown needs at least 2 options');
    expect((await agent.post('/api/configuration/rotating-shifts').send({ name: 'R', steps: [1, 1] })).body.errors.steps).toMatch(/only once/);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('checks shift schedule times (a night shift may end the next day)', async () => {
    const agent = await signedIn();
    const day = await agent.post('/api/configuration/shift-schedules').send({ ...SCHEDULE, end_time: '08:00' });
    expect(day.body.errors.end_time).toMatch(/after start/);
    const long = await agent.post('/api/configuration/shift-schedules').send({ ...SCHEDULE, minimum_working_hours: '10:00' });
    expect(long.body.errors.minimum_working_hours).toBe('Cannot be longer than the shift');
    const auto = await agent.post('/api/configuration/shift-schedules').send({ ...SCHEDULE, auto_checkout: true });
    expect(auto.body.errors.auto_checkout_time).toBe('Auto check-out time is required');

    repo.create.mockResolvedValue(9);
    repo.findById.mockResolvedValue({ id: 9, name: 'Night Shift · Monday' } as never);
    const night = await agent.post('/api/configuration/shift-schedules')
      .send({ ...SCHEDULE, start_time: '22:00', end_time: '06:00', minimum_working_hours: '07:30', is_night_shift: true });
    expect(night.status).toBe(201);
    expect(repo.create.mock.calls[0]![1]).toMatchObject({ minimum_working_minutes: 450, is_night_shift: true, auto_checkout_time: null });
  });

  it('creates one schedule per chosen day, refusing days the shift already has', async () => {
    const agent = await signedIn();
    const { day: _day, ...hours } = SCHEDULE;
    const none = await agent.post('/api/configuration/shift-schedules').send({ ...hours, days: [], end_time: '' });
    expect(none.body.errors).toMatchObject({ days: 'Day is required', end_time: expect.any(String) });

    repo.scheduledDays.mockResolvedValueOnce(['monday']);
    const clash = await agent.post('/api/configuration/shift-schedules').send({ ...hours, days: ['monday', 'tuesday'] });
    expect(clash.body.errors.days).toBe('This shift already has a schedule for Monday');
    expect(repo.create).not.toHaveBeenCalled();

    repo.create.mockResolvedValueOnce(7).mockResolvedValueOnce(8);
    repo.findById.mockResolvedValue({ id: 7, name: 'Regular Shift' } as never);
    const response = await agent.post('/api/configuration/shift-schedules').send({ ...hours, days: ['tuesday', 'wednesday'] });
    expect(response.status).toBe(201);
    expect(response.body.created).toBe(2);
    expect(repo.create.mock.calls.map((call) => (call[1] as { day: string }).day)).toEqual(['tuesday', 'wednesday']);
  });

  it('saves a rotation with its steps in order', async () => {
    repo.create.mockResolvedValue(3);
    repo.findById.mockResolvedValue({ id: 3, name: 'Rotation' } as never);
    const res = await (await signedIn()).post('/api/configuration/rotating-shifts').send({ name: 'Rotation', steps: [2, 1, 4] });
    expect(res.status).toBe(201);
    expect(repo.create).toHaveBeenCalledWith('rotating-shifts', { name: 'Rotation' }, {});
    expect(repo.setSteps).toHaveBeenCalledWith(expect.objectContaining({ table: 'rotating_shift_steps' }), 3, [2, 1, 4], {});
  });

  it('rejects steps that no longer exist', async () => {
    repo.countExisting.mockResolvedValue(1);
    const res = await (await signedIn()).post('/api/configuration/rotating-shifts').send({ name: 'Rotation', steps: [1, 99] });
    expect(res.status).toBe(422);
    expect(res.body.errors.steps).toBe('A chosen value no longer exists');
  });

  it('updates and returns 404 for a missing row', async () => {
    const agent = await signedIn();
    repo.findById.mockResolvedValueOnce(undefined as never);
    expect((await agent.put('/api/configuration/work-types/5').send({ name: 'Remote' })).status).toBe(404);
    repo.findById.mockResolvedValue({ id: 5, name: 'Remote' } as never);
    repo.update.mockResolvedValue(true);
    expect((await agent.put('/api/configuration/work-types/5').send({ name: 'Remote' })).status).toBe(200);
  });

  it('refuses to delete anything still in use and says where it is used', async () => {
    repo.findNames.mockResolvedValue([{ id: 1, name: 'Night Shift' }]);
    repo.usage.mockResolvedValue(new Map([[1, ['4 employees', '5 shift schedules']]]));
    const res = await (await signedIn()).delete('/api/configuration/shifts/1');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('"Night Shift" is used by 4 employees and 5 shift schedules. Move or remove them first, then delete.');
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('deletes unused rows in bulk', async () => {
    repo.findNames.mockResolvedValue([{ id: 2, name: 'A' }, { id: 3, name: 'B' }]);
    repo.remove.mockResolvedValue(2);
    const res = await (await signedIn()).post('/api/configuration/employee-types/bulk-delete').send({ ids: [2, 3] });
    expect(res.body).toEqual({ deleted: 2 });
  });

  it('lets a view-only role list but not change anything', async () => {
    access.expand.mockResolvedValue({
      roles: [{ id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false }],
      grants: [{ role_id: 4, key: 'employee.configuration_shift.view', scope: 'all' }, { role_id: 4, key: 'employee.configuration_work_type.create', scope: 'all' }], fields: [],
    });
    repo.list.mockResolvedValue([] as never);
    const agent = await signedIn();
    expect((await agent.get('/api/configuration/shifts')).status).toBe(200);
    expect((await agent.post('/api/configuration/shifts').send({ name: 'X' })).status).toBe(403);
    expect((await agent.put('/api/configuration/shifts/1').send({ name: 'X' })).status).toBe(403);
    expect((await agent.delete('/api/configuration/shifts/1')).status).toBe(403);
    // "Create New" in the employee form follows the same permission.
    expect((await agent.post('/api/lookups/shifts').send({ name: 'X' })).status).toBe(403);
    // Each tab has its own permission: viewing Shift does not open Work Type, creating a Work Type does not view Shift Schedule.
    expect((await agent.get('/api/configuration/work-types')).status).toBe(403);
    expect((await agent.get('/api/configuration/shift-schedules')).status).toBe(403);
  });

  it('gives no access without the permission', async () => {
    access.expand.mockResolvedValue({ roles: [{ id: 2, key: 'employee', name: 'Employee', grants_all: false }], grants: [], fields: [] });
    expect((await (await signedIn()).get('/api/configuration/shifts')).status).toBe(403);
  });
});
