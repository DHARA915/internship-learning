import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { adminUser } from '../../../fixtures/users.js';
import { accountRepository } from '../../../../src/repositories/access/access.account.repository.js';
import path from 'node:path';
import { UPLOAD_ROOT } from '../../../../src/config/uploads.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({
  employeeRepository: { list: vi.fn(), listIds: vi.fn(), exportRows: vi.fn(), findById: vi.fn(), exists: vi.fn(), managerChain: vi.fn(), orgParents: vi.fn(), create: vi.fn(), update: vi.fn(), setActive: vi.fn(), remove: vi.fn(), names: vi.fn(), usage: vi.fn(), getPhoto: vi.fn(), setPhoto: vi.fn(), nextBadgeId: vi.fn() },
}));
vi.mock('../../../../src/repositories/employee/employee.rotationAssign.repository.js', async (orig) => ({
  ...(await orig<object>()), rotationAssignRepository: { activeFor: vi.fn(async () => ({ rotation: { id: 1, name: 'Day / Evening Rotation', steps: [] }, based_on: 'after', rotate_after_days: 7, rotate_every: null })) },
}));
vi.mock('../../../../src/repositories/access/access.account.repository.js', () => ({ accountRepository: { deactivateForEmployees: vi.fn(async () => []) } }));
const users = vi.mocked(userRepository);

/** A complete Personal Information step (all fields are required). */
const PERSONAL = {
  badge_id: 'EMP0100', first_name: 'Dhruv', last_name: 'Patel', email: 'd@x.com', phone: '+91 98765 43210', gender: 'Male',
  address: 'CG Road', country: 'India', state: 'Gujarat', city: 'Ahmedabad', zip: '380009', dob: '1999-08-10',
  qualification: 'B.E.', experience: '2', marital_status: 'Single', children: '0',
  emergency_contact: '+91 90000 00000', emergency_contact_name: 'Asha Patel', emergency_contact_relation: 'Mother',
};
const repo = vi.mocked(employeeRepository);

async function signedIn() {
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'admin', password: 'admin' });
  return agent;
}

describe('employee routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
    repo.managerChain.mockResolvedValue([]);
    repo.orgParents.mockResolvedValue({ positionDepartment: null, rolePosition: null });
  });

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/employees')).status).toBe(401);
  });

  it('lists with validated, defaulted query params', async () => {
    repo.list.mockResolvedValue({ rows: [], total: 0 });
    const res = await (await signedIn()).get('/api/employees?department_id=3&is_active=true&search=emily');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], total: 0, page: 1, per_page: 20 });
    expect(repo.list).toHaveBeenCalledWith(expect.objectContaining({ department_id: 3, is_active: true, search: 'emily', sort: 'badge_id', order: 'asc' }), { scope: 'all', employeeId: null });
  });

  it('rejects invalid query params with 422', async () => {
    const res = await (await signedIn()).get('/api/employees?per_page=500&sort=password');
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['per_page', 'sort']));
  });

  it('auto-generates the Badge ID when it is left empty', async () => {
    repo.nextBadgeId.mockResolvedValue('EMP0031');
    repo.create.mockResolvedValue(7);
    repo.findById.mockResolvedValue({ employee: { id: 7 }, work: null, bank: null, tag_ids: [], summary: {} } as never);
    const agent = await signedIn();
    expect((await agent.get('/api/employees/next-badge')).body).toEqual({ badge_id: 'EMP0031' });
    const res = await agent.post('/api/employees').send({ personal: { ...PERSONAL, badge_id: '' } });
    expect(res.status).toBe(201);
    expect(repo.create.mock.calls[0]![0].personal.badge_id).toBe('EMP0031');
  });

  it('requires every personal information field', async () => {
    const res = await (await signedIn()).post('/api/employees').send({ personal: { first_name: 'A' } });
    expect(res.status).toBe(422);
    for (const key of ['last_name', 'email', 'phone', 'gender', 'address', 'country', 'city', 'zip', 'dob',
      'qualification', 'experience', 'marital_status', 'children', 'emergency_contact', 'emergency_contact_name', 'emergency_contact_relation']) {
      expect(res.body.errors).toHaveProperty(`personal.${key}`);
    }
    expect(res.body.errors).not.toHaveProperty('personal.state'); // only required when the country has states (checked in the form)
  });

  it('validates the create payload per step', async () => {
    const res = await (await signedIn()).post('/api/employees').send({ personal: { email: 'bad' }, bank: { bank_name: 'X' } });
    expect(res.status).toBe(422);
    expect(res.body.errors).toMatchObject({
      'personal.first_name': 'First name is required', 'personal.email': 'Enter a valid email address', 'bank.account_number': 'This field is required',
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('creates an employee and normalises empty values', async () => {
    repo.create.mockResolvedValue(7);
    repo.findById.mockResolvedValue({ employee: { id: 7 }, work: null, bank: null, tag_ids: [], summary: {} } as never);
    const res = await (await signedIn()).post('/api/employees').send({ personal: { ...PERSONAL, first_name: ' Dhruv ', email: 'D@X.COM', state: '' }, work: { department_id: '2', tag_ids: ['1'] } });
    expect(res.status).toBe(201);
    const input = repo.create.mock.calls[0]![0];
    expect(input.personal).toMatchObject({ first_name: 'Dhruv', email: 'd@x.com', state: null, experience: 2, children: 0 });
    expect(input.work).toMatchObject({ department_id: 2, tag_ids: [1] });
    expect(input.bank).toBeUndefined();
  });

  it('blocks an employee reporting to themselves', async () => {
    repo.exists.mockResolvedValue({ id: 5 } as never);
    const res = await (await signedIn()).put('/api/employees/5').send({ personal: PERSONAL, work: { reporting_manager_id: 5 } });
    expect(res.status).toBe(422);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('a shift or work type moved by a rotation cannot also be set by hand (message under the field)', async () => {
    repo.findById.mockResolvedValue({ employee: {}, work: { shift_id: 1, work_type_id: 1 }, bank: {}, tag_ids: [], summary: { full_name: 'Dhruv Patel' } } as never);
    const res = await (await signedIn()).put('/api/employees/5').send({ personal: PERSONAL, work: { shift_id: 2, work_type_id: 1 } });
    expect(res.status).toBe(422);
    expect(res.body.errors['work.shift_id']).toMatch(/Dhruv Patel is on the shift rotation "Day \/ Evening Rotation"/);
    expect(res.body.errors['work.work_type_id']).toBeUndefined();
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('blocks a reporting loop (the new manager already reports to the employee)', async () => {
    repo.exists.mockResolvedValue({ id: 2 } as never);
    repo.managerChain.mockResolvedValue([2, 5, 1]);
    const res = await (await signedIn()).put('/api/employees/5').send({ personal: { ...PERSONAL, badge_id: 'EMP0005' }, work: { reporting_manager_id: 2 } });
    expect(res.status).toBe(422);
    expect(res.body.errors).toHaveProperty(['work.reporting_manager_id']);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('rejects a job position from another department and a job role from another position', async () => {
    repo.orgParents.mockResolvedValue({ positionDepartment: 3, rolePosition: 9 });
    const res = await (await signedIn()).post('/api/employees').send({ personal: PERSONAL, work: { department_id: 1, job_position_id: 4, job_role_id: 7 } });
    expect(res.status).toBe(422);
    expect(res.body.errors).toEqual({
      'work.job_role_id': 'This job role is not part of the selected job position',
      'work.job_position_id': 'This job position is not in the selected department',
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('fills in the department from the chosen job position', async () => {
    repo.orgParents.mockResolvedValue({ positionDepartment: 3, rolePosition: 4 });
    repo.create.mockResolvedValue(7);
    repo.findById.mockResolvedValue({ employee: { id: 7 }, work: null, bank: null, tag_ids: [], summary: {} } as never);
    const res = await (await signedIn()).post('/api/employees').send({ personal: { ...PERSONAL, badge_id: 'EMP0099' }, work: { job_position_id: 4, job_role_id: 7 } });
    expect(res.status).toBe(201);
    expect(repo.create.mock.calls[0]![0].work).toMatchObject({ department_id: 3, job_position_id: 4, job_role_id: 7 });
  });

  it('maps a duplicate badge id to 409', async () => {
    repo.create.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505', constraint: 'employees_badge_id_unique' }));
    const res = await (await signedIn()).post('/api/employees').send({ personal: { ...PERSONAL, badge_id: 'EMP0001' } });
    expect(res.status).toBe(409);
    expect(res.body.errors).toEqual({ 'personal.badge_id': 'Badge ID already exists' });
  });

  it('archives and deletes in bulk', async () => {
    repo.setActive.mockResolvedValue(2);
    repo.remove.mockResolvedValue({ deleted: 2, photos: [] });
    const agent = await signedIn();
    expect((await agent.post('/api/employees/archive').send({ ids: [1, 2], is_active: false })).body).toEqual({ updated: 2 });
    expect(accountRepository.deactivateForEmployees).toHaveBeenCalledWith([1, 2]);
    expect((await agent.post('/api/employees/bulk-delete').send({ ids: [1, 2] })).body).toEqual({ deleted: 2 });
    expect((await agent.post('/api/employees/bulk-delete').send({ ids: [] })).status).toBe(422);
  });

  it('reports what deleting one employee would affect, for the delete-confirmation dialog', async () => {
    repo.names.mockResolvedValue(['Priya Shah']);
    repo.usage.mockResolvedValue({
      notes: 3, documents: 2, history: 5, contracts: 1, shiftRequests: 0, workTypeRequests: 0, documentRequests: 1,
      workSchedules: 1, rosterEntries: 10, attendances: 40, attendanceRequests: 2, leaveRequests: 4, leaveBalances: 3, disciplinaryActions: 0, userAccounts: ['priya.shah'],
    });
    const res = await (await signedIn()).get('/api/employees/7/usage');
    expect(res.status).toBe(200);
    expect(repo.names).toHaveBeenCalledWith([7]);
    expect(res.body).toMatchObject({
      record_label: 'Priya Shah',
      blocked: [],
      related: expect.arrayContaining([
        { key: 'user_accounts', label: 'Login Accounts', count: 1, items: [{ label: 'priya.shah' }] },
        { key: 'notes', label: 'Notes', count: 3 },
        { key: 'attendances', label: 'Attendance Records', count: 40 },
        { key: 'attendance_requests', label: 'Attendance Requests', count: 2 },
        { key: 'leave_balances', label: 'Leave Balances', count: 3 },
      ]),
    });
  });

  it('reports a combined label for several employees at once, and 404s for one that no longer exists', async () => {
    repo.names.mockResolvedValue(['Priya Shah', 'Rohan Mehta']);
    repo.usage.mockResolvedValue({
      notes: 0, documents: 0, history: 0, contracts: 0, shiftRequests: 0, workTypeRequests: 0, documentRequests: 0,
      workSchedules: 0, rosterEntries: 0, attendances: 0, attendanceRequests: 0, leaveRequests: 0, leaveBalances: 0, disciplinaryActions: 0, userAccounts: [],
    });
    const agent = await signedIn();
    const res = await agent.post('/api/employees/usage').send({ ids: [7, 8] });
    expect(res.body.record_label).toBe('2 employees');
    repo.names.mockResolvedValue([]);
    expect((await agent.get('/api/employees/9/usage')).status).toBe(404);
  });

  it('returns 404 for an unknown employee', async () => {
    repo.findById.mockResolvedValue(null);
    expect((await (await signedIn()).get('/api/employees/999')).status).toBe(404);
  });
});

describe('employee photo upload', () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  beforeEach(() => {
    vi.clearAllMocks();
    users.findByLogin.mockResolvedValue(adminUser());
    users.findById.mockResolvedValue(adminUser());
  });

  it('accepts a real PNG and stores its path', async () => {
    repo.getPhoto.mockResolvedValue(null);
    const res = await (await signedIn()).post('/api/employees/3/photo').attach('photo', PNG, { filename: 'me.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body.photo_url).toMatch(/^\/uploads\/employees\/[0-9a-f-]+\.png$/);
    expect(repo.setPhoto).toHaveBeenCalledWith(3, res.body.photo_url);
    (await import('node:fs')).rmSync(path.join(UPLOAD_ROOT, 'employees', res.body.photo_url.split('/').pop()), { force: true });
  });

  it('rejects a file whose content is not an image even if it claims to be', async () => {
    const res = await (await signedIn()).post('/api/employees/3/photo')
      .attach('photo', Buffer.from('<svg onload="alert(1)"></svg>'), { filename: 'x.png', contentType: 'image/png' });
    expect(res.status).toBe(422);
    expect(repo.setPhoto).not.toHaveBeenCalled();
  });

  it('rejects SVG and other types', async () => {
    const res = await (await signedIn()).post('/api/employees/3/photo').attach('photo', Buffer.from('<svg/>'), { filename: 'x.svg', contentType: 'image/svg+xml' });
    expect(res.status).toBe(422);
    expect(res.body.errors.photo).toBe('Upload a JPG, PNG or WebP image');
  });

  it('rejects files over 5 MB', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await (await signedIn()).post('/api/employees/3/photo').attach('photo', big, { filename: 'big.png', contentType: 'image/png' });
    expect(res.status).toBe(422);
    expect(res.body.errors.photo).toBe('Photo must be 5 MB or smaller');
  });

  it('removes a photo', async () => {
    repo.getPhoto.mockResolvedValue('/uploads/employees/old.png');
    const res = await (await signedIn()).delete('/api/employees/3/photo');
    expect(res.body).toEqual({ photo_url: null });
    expect(repo.setPhoto).toHaveBeenCalledWith(3, null);
  });

  it('serves uploads only to signed-in users', async () => {
    expect((await request(createApp()).get('/uploads/employees/anything.png')).status).toBe(401);
  });
});
