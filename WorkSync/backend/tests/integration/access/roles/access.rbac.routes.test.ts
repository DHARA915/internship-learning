import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { employeesInScope } from '../../../../src/repositories/access/access.scope.js';
import { employeeRepository } from '../../../../src/repositories/employee/employee.employees.repository.js';
import { accountRepository } from '../../../../src/repositories/access/access.account.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ applyEmployeeScope: vi.fn((queryBuilder) => queryBuilder), employeesInScope: vi.fn(async () => true) }));
vi.mock('../../../../src/repositories/employee/employee.employees.repository.js', () => ({
  PERSONAL_GROUP: ['email', 'phone', 'dob'],
  employeeRepository: { list: vi.fn(), findById: vi.fn(), exists: vi.fn(), update: vi.fn(), create: vi.fn(), nextBadgeId: vi.fn() },
}));
vi.mock('../../../../src/repositories/access/access.account.repository.js', () => ({
  accountRepository: { findById: vi.fn(), manualRoles: vi.fn(), employee: vi.fn(), usernameTaken: vi.fn(async () => false), create: vi.fn(), deactivateForEmployees: vi.fn() },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const inScope = vi.mocked(employeesInScope);
const employees = vi.mocked(employeeRepository);
const accounts = vi.mocked(accountRepository);

const EMPLOYEE_ROLE = { id: 2, key: 'employee', name: 'Employee', grants_all: false };
const HR_EXEC_ROLE = { id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false };
const employeeGrants = [
  { role_id: 2, key: 'employee.employee.view', scope: 'own' },
  { role_id: 2, key: 'employee.org_chart.view', scope: 'all' },
];
const hidden = [{ role_id: 2, field_group: 'personal', access: 'hidden' }, { role_id: 2, field_group: 'sensitive', access: 'hidden' }];

/** Signs in as a user linked to employee 9 holding the given grants. */
async function signedInAs(opts: { grants?: typeof employeeGrants; roles?: (typeof EMPLOYEE_ROLE)[]; user?: Parameters<typeof adminUser>[0] } = {}) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9, ...opts.user });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue({ roles: opts.roles ?? [EMPLOYEE_ROLE], grants: opts.grants ?? employeeGrants, fields: hidden });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

const FOUND = { employee: { id: 3, first_name: 'Ahmed', email: 'a@x.com', phone: '1', dob: '1990-01-01' }, work: null, bank: { bank_name: 'B' }, tag_ids: [], summary: {} };

describe('role-based access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    inScope.mockResolvedValue(true);
  });

  it('returns roles and permissions with the session', async () => {
    const res = await (await signedInAs()).get('/api/auth/me');
    expect(res.body.access).toEqual({
      roles: [{ key: 'employee', name: 'Employee' }], all: false,
      permissions: { 'employee.employee.view': 'own', 'employee.org_chart.view': 'all' }, fields: { personal: 'hidden', sensitive: 'hidden' },
    });
    expect(res.body.user).toMatchObject({ employeeId: 9, mustChangePassword: false });
  });

  it('scopes lists to the permission scope and denies missing permissions', async () => {
    employees.list.mockResolvedValue({ rows: [], total: 0 });
    const agent = await signedInAs();
    expect((await agent.get('/api/employees')).status).toBe(200);
    expect(employees.list).toHaveBeenCalledWith(expect.anything(), { scope: 'own', employeeId: 9 });
    expect((await agent.post('/api/employees').send({})).status).toBe(403);
    expect((await agent.get('/api/contracts')).status).toBe(403);
    expect((await agent.get('/api/roles')).status).toBe(403);
  });

  it('refuses records outside the scope', async () => {
    employees.findById.mockResolvedValue(FOUND as never);
    inScope.mockResolvedValue(false);
    const res = await (await signedInAs()).get('/api/employees/3');
    expect(res.status).toBe(403);
  });

  it('hides personal and sensitive fields of other people, but not your own', async () => {
    employees.findById.mockResolvedValue(FOUND as never);
    const agent = await signedInAs();
    const other = await agent.get('/api/employees/3');
    expect(other.body.employee).toMatchObject({ first_name: 'Ahmed', email: null, phone: null, dob: null });
    expect(other.body.bank).toBeNull();
    expect(other.body.restricted).toEqual(['personal', 'sensitive']);
    employees.findById.mockResolvedValue({ ...FOUND, employee: { ...FOUND.employee, id: 9 } } as never);
    const own = await agent.get('/api/employees/9');
    expect(own.body.employee.email).toBe('a@x.com');
    expect(own.body.bank).toEqual({ bank_name: 'B' });
  });

  it('blocks everything but auth until a temporary password is replaced', async () => {
    const agent = await signedInAs({ user: { must_change_password: true } });
    const res = await agent.get('/api/employees');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it('changes the password with the policy, ending other sessions', async () => {
    const agent = await signedInAs();
    const weak = await agent.post('/api/auth/change-password').send({ current_password: 'admin', new_password: 'short' });
    expect(weak.status).toBe(422);
    expect(weak.body.errors.new_password).toMatch(/15/);
    const wrong = await agent.post('/api/auth/change-password').send({ current_password: 'nope', new_password: 'a long and quiet river' });
    expect(wrong.body.errors.current_password).toMatch(/incorrect/);
    const response = await agent.post('/api/auth/change-password').send({ current_password: 'admin', new_password: 'a long and quiet river' });
    expect(response.status).toBe(200);
    expect(users.setPassword).toHaveBeenCalledWith(5, expect.any(String), { mustChange: false, tempExpiresAt: null });
    expect(String(response.headers['set-cookie'])).toMatch(/ws_session=/);
  });

  it("doesn't let HR assign a role with more power than their own", async () => {
    const grants = [{ role_id: 4, key: 'access.account.create', scope: 'all' }, { role_id: 4, key: 'employee.employee.view', scope: 'all' }];
    const agent = await signedInAs({ roles: [HR_EXEC_ROLE], grants });
    accounts.employee.mockResolvedValue({ id: 3, is_active: true, badge_id: 'EMP0003', name: 'Ahmed Hassan', email: 'ahmed@x.com' });
    accounts.manualRoles.mockResolvedValue([{ id: 6, key: 'hr_manager', name: 'HR Manager', description: null, grants_all: false }]);
    // Role 6 needs a permission the actor lacks.
    access.expand.mockImplementation(async (ids: number[]) => ids.includes(6)
      ? { roles: [], grants: [{ role_id: 6, key: 'employee.employee.delete', scope: 'all' }], fields: [] }
      : { roles: [HR_EXEC_ROLE], grants, fields: hidden });
    const res = await agent.post('/api/accounts').send({ employee_id: 3, role_ids: [6] });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/HR Manager/);
    expect(accounts.create).not.toHaveBeenCalled();
  });

  it('allows one hand-picked role per login', async () => {
    const grants = [{ role_id: 4, key: 'access.account.create', scope: 'all' }, { role_id: 4, key: 'access.account.edit', scope: 'all' }];
    const agent = await signedInAs({ roles: [HR_EXEC_ROLE], grants });
    const res = await agent.post('/api/accounts').send({ employee_id: 3, role_ids: [4, 6] });
    expect(res.status).toBe(422);
    expect(res.body.errors.role_ids).toMatch(/only one role/);
    expect((await agent.put('/api/accounts/5/roles').send({ role_ids: [4, 6] })).status).toBe(422);
    expect(accounts.create).not.toHaveBeenCalled();
  });

  it('creates a login with a one-time temporary password', async () => {
    const grants = [{ role_id: 4, key: 'access.account.create', scope: 'all' }];
    const agent = await signedInAs({ roles: [HR_EXEC_ROLE], grants });
    accounts.employee.mockResolvedValue({ id: 3, is_active: true, badge_id: 'EMP0003', name: 'Ahmed Hassan', email: 'ahmed.hassan@mycompany.com' });
    accounts.manualRoles.mockResolvedValue([]);
    accounts.create.mockResolvedValue(12);
    accounts.findById.mockResolvedValue({ id: 12, username: 'ahmed.hassan' } as never);
    const res = await agent.post('/api/accounts').send({ employee_id: 3 });
    expect(res.status).toBe(201);
    expect(res.body.temporary_password).toMatch(/^[A-Za-z2-9-]{19}$/);
    const [row] = accounts.create.mock.calls[0]!;
    expect(row).toMatchObject({ username: 'ahmed.hassan', employee_id: 3 });
    expect(row.password_hash).not.toBe(res.body.temporary_password);
  });
});
