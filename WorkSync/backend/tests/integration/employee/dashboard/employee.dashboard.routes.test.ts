import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../../../src/app.js';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { employeeDashboardRepository } from '../../../../src/repositories/employee/employee.dashboard.repository.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/access/access.repository.js', async () => (await import('../../../helpers/mocks.js')).accessRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
vi.mock('../../../../src/repositories/access/access.scope.js', () => ({ employeesInScope: vi.fn(async () => true), applyEmployeeScope: vi.fn((queryBuilder: unknown) => queryBuilder) }));
vi.mock('../../../../src/repositories/employee/employee.dashboard.repository.js', () => ({
  employeeDashboardRepository: {
    distribution: vi.fn(), departmentStatus: vi.fn(), perManager: vi.fn(), jobPositions: vi.fn(), movement: vi.fn(), headcount: vi.fn(), newEmployees: vi.fn(), expiringDocuments: vi.fn(), pending: vi.fn(),
  },
}));
vi.mock('../../../../src/repositories/employee/employee.shiftRoster.repository.js', () => ({
  shiftRosterRepository: {
    employees: vi.fn(async () => ({ rows: [{ id: 9, name: 'Hannah', badge_id: 'B9', photo_url: null, is_active: true, department: null, job_position: null, shift_id: 1 }], total: 1 })),
    requests: vi.fn(async () => []), rotations: vi.fn(async () => []), overrides: vi.fn(async () => []), shifts: vi.fn(async () => [{ id: 1, name: 'Regular Shift' }]),
    schedules: vi.fn(async () => []), inScope: vi.fn(async (ids: number[]) => new Set(ids)),
  },
}));
vi.mock('../../../../src/repositories/employee/employee.rotationAssign.repository.js', async (orig) => ({
  ...(await orig<object>()), rotationAssignRepository: { list: vi.fn(async () => []), inScope: vi.fn(async (ids: number[]) => new Set(ids)) },
}));

const users = vi.mocked(userRepository);
const access = vi.mocked(accessRepository);
const repo = vi.mocked(employeeDashboardRepository);

const ROLE = { id: 4, key: 'custom', name: 'Custom', grants_all: false };
const grants = (scope: string, ...keys: string[]) => keys.map((currentKeys) => ({ role_id: 4, key: currentKeys, scope }));
async function signedIn(grant?: ReturnType<typeof grants>) {
  const user = adminUser({ id: 5, username: 'hannah', employee_id: 9 });
  users.findByLogin.mockResolvedValue(user);
  users.findById.mockResolvedValue(user);
  access.expand.mockResolvedValue(grant ? { roles: [ROLE], grants: grant, fields: [] } : { roles: [{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true }], grants: [], fields: [] });
  const agent = request.agent(createApp());
  await agent.post('/api/auth/login').send({ username: 'hannah', password: 'admin' });
  return agent;
}

describe('/api/employee-dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.pending.mockResolvedValue({ documents: 4, workTypes: 3, shifts: 1, swaps: 2, swapsToAnswer: 5 });
    repo.distribution.mockResolvedValue([{ name: 'Office', value: 7 }, { name: 'Remote', value: 3 }]);
    repo.departmentStatus.mockResolvedValue([{ name: 'Sales (Active)', value: 4 }, { name: 'Sales (Inactive)', value: 1 }]);
    repo.perManager.mockResolvedValue([{ name: 'Emily', value: 4 }]);
    repo.jobPositions.mockResolvedValue([{ department: 'Eng', position: 'Dev', value: 3 }, { department: 'Eng', position: 'QA', value: 1 }, { department: 'HR', position: 'Exec', value: 2 }]);
    repo.movement.mockResolvedValue([]);
    repo.headcount.mockResolvedValue(10);
    repo.newEmployees.mockResolvedValue({ total: 0, rows: [] });
    repo.expiringDocuments.mockResolvedValue({ total: 1, rows: [{ id: 1, title: 'Passport', employee_name: 'Priya', employee_id: 3, photo_url: null, expiry_date: '2999-01-01' }] } as never);
  });

  it('company view for HR (scope all): every chart, the request cards and the lists', async () => {
    const res = await (await signedIn(grants('all', 'employee.dashboard.view', 'employee.document_request.view', 'employee.work_type_request.view', 'employee.shift_request.view'))).get('/api/employee-dashboard');
    expect(res.status).toBe(200);
    expect(res.body.view).toBe('company');
    expect(res.body.cards.map((card: { label: string; value: number }) => [card.label, card.value])).toEqual([
      ['Document Requests', 4], ['Work Type Requests', 3], ['Shift Requests', 1], ['Shift Allocation Requests', 2],
    ]);
    expect(res.body.total_employees).toBe(10);
    expect(Object.keys(res.body.charts)).toEqual(['work_types', 'shifts', 'departments', 'per_manager', 'turnover', 'job_positions', 'position_headcount']);
    expect(res.body.charts.turnover.months).toHaveLength(6);
    expect(res.body.charts.job_positions.rows[0]).toMatchObject({ department: 'Eng', Dev: 3, QA: 1 });
    expect(res.body.charts.position_headcount.rows[0]).toMatchObject({ position: 'Dev', Eng: 3 });
    expect(res.body.expiring_documents.rows[0].days_left).toBeGreaterThan(0);
  });

  it('team view for a manager: the same shape, limited by the repositories to the team', async () => {
    const res = await (await signedIn(grants('direct_reports', 'employee.dashboard.view'))).get('/api/employee-dashboard');
    expect(res.body.view).toBe('team');
    expect(res.body.cards).toEqual([]); // no request permissions → no request cards
    expect(res.body.charts.departments).toEqual([{ name: 'Sales (Active)', value: 4 }, { name: 'Sales (Inactive)', value: 1 }]);
    expect(repo.headcount).toHaveBeenCalledWith(expect.objectContaining({ scope: 'direct_reports' }));
  });

  it('personal view for an employee: own week, own swaps to answer, no company charts', async () => {
    const res = await (await signedIn(grants('own', 'employee.dashboard.view', 'employee.shift_request.view', 'employee.shift_roster.view', 'employee.rotating_shift.view'))).get('/api/employee-dashboard');
    expect(res.body.view).toBe('personal');
    expect(res.body.charts).toBeUndefined();
    expect(res.body.me.week).toHaveLength(7);
    expect(res.body.cards.find((card: { key: string }) => card.key === 'shift_allocations')).toMatchObject({ label: 'Swaps Waiting for You', value: 5 });
    expect(repo.distribution).not.toHaveBeenCalled();
  });

  it('needs the dashboard permission', async () => {
    expect((await (await signedIn(grants('own', 'employee.shift_request.view'))).get('/api/employee-dashboard')).status).toBe(403);
  });
});
