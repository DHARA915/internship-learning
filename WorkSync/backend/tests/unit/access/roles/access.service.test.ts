import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RANK, accessService, mayActOnRank, rankOfAccess } from '../../../../src/services/access/access.service.js';
import { accessRepository } from '../../../../src/repositories/access/access.repository.js';
import { mayDecide } from '../../../../src/services/attendance/attendance.request.mapper.js';
import { passwordProblem, generateTemporaryPassword } from '../../../../src/utils/password.js';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';

// Only the role and HR rank lookups are mocked; the other tests here never reach the database.
vi.mock('../../../../src/repositories/access/access.repository.js', () => ({ accessRepository: { expand: vi.fn(), ranksOf: vi.fn(), namesOf: vi.fn(), employeesWithPermission: vi.fn() } }));

const actor = (over: Partial<ResolvedAccess> = {}): ResolvedAccess => ({
  employeeId: 7, all: false, roles: [], grants: { 'employee.employee.view': 'all', 'employee.employee.edit': 'direct_reports' },
  fields: { personal: 'edit', sensitive: 'view' }, ...over,
});

describe('accessService', () => {
  it('denies by default and reports scopes', () => {
    const resolvedAccess = actor();
    expect(accessService.scopeOf(resolvedAccess, 'employee.employee.view')).toBe('all');
    expect(accessService.scopeOf(resolvedAccess, 'employee.employee.delete')).toBeNull();
    expect(() => accessService.require(resolvedAccess, 'employee.employee.delete')).toThrow(/permission/);
    expect(accessService.scopeOf(actor({ all: true }), 'anything.at.all')).toBe('all');
  });

  it('prevents privilege escalation: a role can only be granted by someone who already holds all of it', () => {
    const resolvedAccess = actor();
    const same = { grantsAll: false, roles: [], grants: { 'employee.employee.edit': 'own' as const }, fields: { personal: 'view' as const, sensitive: 'hidden' as const } };
    expect(accessService.covers(resolvedAccess, same)).toBe(true);
    expect(accessService.covers(resolvedAccess, { ...same, grants: { 'employee.employee.edit': 'all' } })).toBe(false); // wider scope
    expect(accessService.covers(resolvedAccess, { ...same, grants: { 'employee.employee.delete': 'own' } })).toBe(false); // missing permission
    expect(accessService.covers(resolvedAccess, { ...same, fields: { personal: 'view', sensitive: 'edit' } })).toBe(false); // more field access
    expect(accessService.covers(resolvedAccess, { ...same, grantsAll: true })).toBe(false); // Super Admin
  });

  it('always lets people read their own record', () => {
    const resolvedAccess = actor({ fields: { personal: 'hidden', sensitive: 'hidden' } });
    expect(accessService.fieldAccess(resolvedAccess, 7)).toEqual({ personal: 'view', sensitive: 'view' });
    expect(accessService.fieldAccess(resolvedAccess, 8)).toEqual({ personal: 'hidden', sensitive: 'hidden' });
  });

  it('reports who actually holds a permission — for handing out a permission-gated duty, not for the viewer\'s own scope', async () => {
    vi.mocked(accessRepository).employeesWithPermission.mockResolvedValue(new Set([3, 8]));
    await expect(accessService.employeesHolding('recruitment.pipeline.edit')).resolves.toEqual(new Set([3, 8]));
    expect(accessRepository.employeesWithPermission).toHaveBeenCalledWith('recruitment.pipeline.edit');
  });
});

describe('password policy (NIST SP 800-63B-4)', () => {
  it('needs length, not composition rules', () => {
    expect(passwordProblem('Short1!')).toMatch(/at least 15/);
    expect(passwordProblem('correct horse battery staple')).toBeNull();
    expect(passwordProblem('x'.repeat(65))).toMatch(/at most/);
  });

  it('refuses common passwords, sequences and personal details', () => {
    expect(passwordProblem('aaaaaaaaaaaaaaaa')).toMatch(/repeating/);
    expect(passwordProblem('abcdefghijklmnop')).toMatch(/sequences/);
    expect(passwordProblem('Password12345678')).toMatch(/too common/); // a common word plus digits
    expect(passwordProblem('password1234567!')).toMatch(/too common/);
    expect(passwordProblem('olivia-loves-the-sea', ['olivia.bennett'])).toMatch(/name/);
  });

  it('generates random temporary passwords that meet the policy', () => {
    const value = generateTemporaryPassword();
    expect(value).toMatch(/^[A-Za-z2-9]{4}(-[A-Za-z2-9]{4}){3}$/);
    expect(value).not.toBe(generateTemporaryPassword());
    expect(passwordProblem(value)).toBeNull();
  });
});

/** The HR ladder: Super Admin > HR Manager > HR Executive > everyone else. */
const HR_EXECUTIVE_ID = 3;
const HR_MANAGER_ID = 4;
const EMPLOYEE_ID = 5;
const MANAGER_ID = 2;

const holding = (employeeId: number | null, all: boolean, ...keys: string[]): ResolvedAccess => ({
  employeeId, all, fields: { personal: 'hidden', sensitive: 'hidden' },
  roles: keys.map((key, index) => ({ id: index + 1, key, name: key, grants_all: false })),
  grants: { 'attendance.request.approve': 'all' },
});
const employee = holding(EMPLOYEE_ID, false, 'employee');
const reportingManager = holding(MANAGER_ID, false, 'employee', 'reporting_manager');
const hrExecutive = holding(HR_EXECUTIVE_ID, false, 'employee', 'hr_executive');
const hrManager = holding(HR_MANAGER_ID, false, 'employee', 'hr_executive', 'hr_manager');
const admin = holding(null, true, 'super_admin');

describe('the HR ladder (rank rule)', () => {
  it('ranks Super Admin above HR manager above HR executive above everyone else', () => {
    expect(rankOfAccess(admin)).toBe(RANK.superAdmin);
    expect(rankOfAccess(hrManager)).toBe(RANK.hrManager);
    expect(rankOfAccess(hrExecutive)).toBe(RANK.hrExecutive);
    expect(rankOfAccess(reportingManager)).toBe(RANK.member);
    expect(rankOfAccess(employee)).toBe(RANK.member);
  });

  it('counts a role that grants everything as Super Admin', () => {
    expect(rankOfAccess({ all: false, roles: [{ id: 1, key: 'custom', name: 'Custom', grants_all: true }] })).toBe(RANK.superAdmin);
  });

  it('lets the HR manager act on HR executives, managers and employees, but not on another HR manager or themselves', () => {
    expect(mayActOnRank(hrManager, 10, RANK.hrExecutive)).toBe(true);
    expect(mayActOnRank(hrManager, 11, RANK.member)).toBe(true);
    expect(mayActOnRank(hrManager, 12, RANK.hrManager)).toBe(false);
    expect(mayActOnRank(hrManager, HR_MANAGER_ID, RANK.hrManager)).toBe(false);
  });

  it('lets an HR executive act on managers and employees only, never on another HR executive, the HR manager or themselves', () => {
    expect(mayActOnRank(hrExecutive, 11, RANK.member)).toBe(true);
    expect(mayActOnRank(hrExecutive, 10, RANK.hrExecutive)).toBe(false);
    expect(mayActOnRank(hrExecutive, HR_MANAGER_ID, RANK.hrManager)).toBe(false);
    expect(mayActOnRank(hrExecutive, HR_EXECUTIVE_ID, RANK.hrExecutive)).toBe(false);
  });

  it('lets the Super Admin act on the HR manager and on anyone', () => {
    expect(mayActOnRank(admin, HR_MANAGER_ID, RANK.hrManager)).toBe(true);
    expect(mayActOnRank(admin, HR_EXECUTIVE_ID, RANK.hrExecutive)).toBe(true);
  });

  it('leaves a reporting manager to the permission scope (their direct reports) but never lets anyone without HR rank act on themselves', () => {
    expect(mayActOnRank(reportingManager, 20, RANK.member)).toBe(true);
    expect(mayActOnRank(reportingManager, 21, RANK.hrExecutive)).toBe(true);
    expect(mayActOnRank(reportingManager, MANAGER_ID, RANK.member)).toBe(false);
    expect(mayActOnRank(employee, EMPLOYEE_ID, RANK.member)).toBe(false);
  });
});

describe('accessService: the HR ladder applied to people', () => {
  const repository = vi.mocked(accessRepository);
  beforeEach(() => {
    accessService.forgetRanks();
    repository.ranksOf.mockImplementation(async (ids) => new Map([[HR_EXECUTIVE_ID, 2], [HR_MANAGER_ID, 3]].filter(([id]) => ids.includes(id!)) as [number, number][]));
    repository.namesOf.mockImplementation(async (ids) => ids.map((id) => `Person ${id}`));
  });

  it('lets an HR executive act on an employee but refuses an HR executive, the HR manager and themselves, naming who', async () => {
    await expect(accessService.assertMayActOn(hrExecutive, [EMPLOYEE_ID], 'assign leave to')).resolves.toBeUndefined();
    await expect(accessService.assertMayActOn(hrExecutive, [HR_MANAGER_ID], 'assign leave to')).rejects.toThrow(/cannot assign leave to Person 4/);
    await expect(accessService.assertMayActOn(hrExecutive, [HR_EXECUTIVE_ID], 'assign leave to')).rejects.toThrow(/cannot assign leave to yourself/);
    await expect(accessService.assertMayActOn(hrExecutive, [EMPLOYEE_ID, HR_MANAGER_ID], 'assign leave to')).rejects.toThrow(/Person 4/);
  });

  it('lets the HR manager act on an HR executive but not on themselves, and the Super Admin on the HR manager without a lookup', async () => {
    await expect(accessService.assertMayActOn(hrManager, [HR_EXECUTIVE_ID], 'assign leave to')).resolves.toBeUndefined();
    await expect(accessService.assertMayActOn(hrManager, [HR_MANAGER_ID], 'assign leave to')).rejects.toThrow(/yourself/);
    repository.ranksOf.mockClear();
    await expect(accessService.assertMayActOn(admin, [HR_MANAGER_ID], 'assign leave to')).resolves.toBeUndefined();
    expect(repository.ranksOf).not.toHaveBeenCalled();
  });

  it('answers a list row from what was read once, and reads again for every write', async () => {
    await accessService.preloadRanks([HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID]);
    expect(accessService.mayActOn(hrExecutive, EMPLOYEE_ID)).toBe(true);
    expect(accessService.mayActOn(hrExecutive, HR_EXECUTIVE_ID)).toBe(false);
    expect(accessService.mayActOn(hrExecutive, HR_MANAGER_ID)).toBe(false);
    expect(accessService.mayActOn(hrManager, HR_EXECUTIVE_ID)).toBe(true);
    repository.ranksOf.mockClear();
    await accessService.assertMayActOn(hrManager, [HR_EXECUTIVE_ID], 'edit');
    expect(repository.ranksOf).toHaveBeenCalledTimes(1);
  });

  it('offers a picker only the people the viewer may act on', async () => {
    expect([...await accessService.actableIds(hrExecutive, [HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID])]).toEqual([EMPLOYEE_ID]);
    expect([...await accessService.actableIds(hrManager, [HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID])]).toEqual([HR_EXECUTIVE_ID, EMPLOYEE_ID]);
  });

  describe('deciding an attendance request', () => {
    const waiting = (employeeId: number) => ({ employee_id: employeeId, kind: 'time_correction', status: 'requested' }) as never;

    it('an HR executive decides an employee’s request, not another HR executive’s or the HR manager’s', async () => {
      await accessService.preloadRanks([HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID]);
      expect(mayDecide(hrExecutive, waiting(EMPLOYEE_ID))).toBe(true);
      expect(mayDecide(hrExecutive, waiting(HR_EXECUTIVE_ID))).toBe(false);
      expect(mayDecide(hrExecutive, waiting(HR_MANAGER_ID))).toBe(false);
    });

    it('the HR manager decides an HR executive’s request but not their own, and the Super Admin decides the HR manager’s', async () => {
      await accessService.preloadRanks([HR_EXECUTIVE_ID, HR_MANAGER_ID]);
      expect(mayDecide(hrManager, waiting(HR_EXECUTIVE_ID))).toBe(true);
      expect(mayDecide(hrManager, waiting(HR_MANAGER_ID))).toBe(false);
      expect(mayDecide(admin, waiting(HR_MANAGER_ID))).toBe(true);
    });
  });
});

describe('what a role gives (rolesAccess)', () => {
  const EMPLOYEE = { id: 2, key: 'employee', name: 'Employee', grants_all: false, parent_role_id: null };
  const MANAGER = { id: 3, key: 'reporting_manager', name: 'Reporting Manager', grants_all: false, parent_role_id: 2 };
  const HR_EXECUTIVE = { id: 4, key: 'hr_executive', name: 'HR Executive', grants_all: false, parent_role_id: 2 };
  const HR_MANAGER = { id: 5, key: 'hr_manager', name: 'HR Manager', grants_all: false, parent_role_id: 4 };
  const VIEW = 'project.project.view';
  const LEAVE = 'leave.leave_request.view';
  type Expanded = Awaited<ReturnType<typeof accessRepository.expand>>;
  const given = (roles: Expanded['roles'], grants: Expanded['grants'], fields: Expanded['fields'] = []) => vi.mocked(accessRepository.expand).mockResolvedValue({ roles, grants, fields });
  const scope = (roleId: number, value: string, key = VIEW) => ({ role_id: roleId, key, scope: value });

  it('a role that sets nothing itself takes what the role it is built on gives', async () => {
    given([EMPLOYEE, HR_EXECUTIVE, HR_MANAGER], [scope(4, 'all'), scope(2, 'own', 'project.task.view')]);
    expect((await accessService.rolesAccess([5])).grants).toEqual({ [VIEW]: 'all', 'project.task.view': 'own' });
  });

  it('its own scope replaces the inherited one, narrower as well as wider', async () => {
    given([EMPLOYEE, HR_EXECUTIVE, HR_MANAGER], [scope(4, 'all'), scope(5, 'own')]);
    expect((await accessService.rolesAccess([5])).grants[VIEW]).toBe('own');
    given([EMPLOYEE, HR_EXECUTIVE, HR_MANAGER], [scope(4, 'own', LEAVE), scope(5, 'department', LEAVE)]);
    expect((await accessService.rolesAccess([5])).grants[LEAVE]).toBe('department');
  });

  it('the nearest role in the chain decides, and the role above it is not changed', async () => {
    given([EMPLOYEE, HR_EXECUTIVE, HR_MANAGER], [scope(2, 'all'), scope(4, 'own')]);
    expect((await accessService.rolesAccess([5])).grants[VIEW]).toBe('own');
    given([EMPLOYEE], [scope(2, 'all')]);
    expect((await accessService.rolesAccess([2])).grants[VIEW]).toBe('all');
  });

  it('the Employee role every account holds does not bring back what the hand-picked role narrowed', async () => {
    given([EMPLOYEE, HR_EXECUTIVE], [scope(2, 'all'), scope(4, 'own')]);
    expect((await accessService.rolesAccess([2, 4])).grants[VIEW]).toBe('own');
  });

  it('two roles held side by side (HR Executive with direct reports): the wider one wins, as before', async () => {
    given([EMPLOYEE, MANAGER, HR_EXECUTIVE], [scope(3, 'direct_reports', LEAVE), scope(4, 'own', LEAVE)]);
    expect((await accessService.rolesAccess([2, 3, 4])).grants[LEAVE]).toBe('direct_reports');
  });

  it('Project and Recruitment know only own and everyone: a scope in between is "own", never everyone', async () => {
    given([HR_EXECUTIVE], ['project.milestone.view', 'recruitment.candidate.view', 'recruitment.interview.view'].flatMap((key) => [scope(4, 'company', key)]).concat(scope(4, 'department', LEAVE), scope(4, 'all')));
    expect((await accessService.rolesAccess([4])).grants).toEqual({
      'project.milestone.view': 'own', 'recruitment.candidate.view': 'own', 'recruitment.interview.view': 'own', [LEAVE]: 'department', [VIEW]: 'all',
    });
  });

  it('employee fields work the same way: "view" replaces an inherited "edit", "hidden" means nothing of its own', async () => {
    const roles = [EMPLOYEE, HR_EXECUTIVE, HR_MANAGER];
    given(roles, [], [{ role_id: 4, field_group: 'personal', access: 'edit' }, { role_id: 4, field_group: 'sensitive', access: 'edit' }, { role_id: 5, field_group: 'personal', access: 'view' }, { role_id: 5, field_group: 'sensitive', access: 'hidden' }]);
    expect((await accessService.rolesAccess([5])).fields).toEqual({ personal: 'view', sensitive: 'edit' });
  });

  it('a Super Admin role still grants everything', async () => {
    given([{ id: 1, key: 'super_admin', name: 'Super Admin', grants_all: true, parent_role_id: null }, EMPLOYEE], [scope(2, 'own')]);
    expect(await accessService.rolesAccess([1, 2])).toMatchObject({ grantsAll: true, fields: { personal: 'edit', sensitive: 'edit' } });
  });
});
