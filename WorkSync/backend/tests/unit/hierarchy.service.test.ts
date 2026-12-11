import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hierarchyService } from '../../src/services/access/access.hierarchy.service.js';
import { accessRepository } from '../../src/repositories/access/access.repository.js';
import { mayDecide } from '../../src/services/attendance/attendance.request.mapper.js';
import type { ResolvedAccess } from '../../src/types/access/access.types.js';

vi.mock('../../src/repositories/access/access.repository.js', () => ({ accessRepository: { ranksOf: vi.fn(), namesOf: vi.fn() } }));

const repository = vi.mocked(accessRepository);
const HR_EXECUTIVE_ID = 3;
const HR_MANAGER_ID = 4;
const EMPLOYEE_ID = 5;

const as = (employeeId: number | null, all: boolean, ...keys: string[]): ResolvedAccess => ({
  employeeId, all, fields: { personal: 'hidden', sensitive: 'hidden' },
  roles: keys.map((key, index) => ({ id: index + 1, key, name: key, grants_all: false })),
  grants: { 'attendance.request.approve': 'all' },
});
const hrExecutive = as(HR_EXECUTIVE_ID, false, 'employee', 'hr_executive');
const hrManager = as(HR_MANAGER_ID, false, 'employee', 'hr_executive', 'hr_manager');
const admin = as(null, true, 'super_admin');

beforeEach(() => {
  hierarchyService.forget();
  repository.ranksOf.mockImplementation(async (ids) => new Map([[HR_EXECUTIVE_ID, 2], [HR_MANAGER_ID, 3]].filter(([id]) => ids.includes(id!)) as [number, number][]));
  repository.namesOf.mockImplementation(async (ids) => ids.map((id) => `Person ${id}`));
});

describe('hierarchyService', () => {
  it('lets an HR executive act on an employee but refuses an HR executive, the HR manager and themselves, naming who', async () => {
    await expect(hierarchyService.assertMayActOn(hrExecutive, [EMPLOYEE_ID], 'assign leave to')).resolves.toBeUndefined();
    await expect(hierarchyService.assertMayActOn(hrExecutive, [HR_MANAGER_ID], 'assign leave to')).rejects.toThrow(/cannot assign leave to Person 4/);
    await expect(hierarchyService.assertMayActOn(hrExecutive, [HR_EXECUTIVE_ID], 'assign leave to')).rejects.toThrow(/cannot assign leave to yourself/);
    await expect(hierarchyService.assertMayActOn(hrExecutive, [EMPLOYEE_ID, HR_MANAGER_ID], 'assign leave to')).rejects.toThrow(/Person 4/);
  });

  it('lets the HR manager act on an HR executive but not on themselves, and the Super Admin on the HR manager', async () => {
    await expect(hierarchyService.assertMayActOn(hrManager, [HR_EXECUTIVE_ID], 'assign leave to')).resolves.toBeUndefined();
    await expect(hierarchyService.assertMayActOn(hrManager, [HR_MANAGER_ID], 'assign leave to')).rejects.toThrow(/yourself/);
    repository.ranksOf.mockClear();
    await expect(hierarchyService.assertMayActOn(admin, [HR_MANAGER_ID], 'assign leave to')).resolves.toBeUndefined();
    expect(repository.ranksOf).not.toHaveBeenCalled();
  });

  it('answers a list row from what was read once, and reads again for every write', async () => {
    await hierarchyService.preload([HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID]);
    expect(hierarchyService.mayActOn(hrExecutive, EMPLOYEE_ID)).toBe(true);
    expect(hierarchyService.mayActOn(hrExecutive, HR_EXECUTIVE_ID)).toBe(false);
    expect(hierarchyService.mayActOn(hrExecutive, HR_MANAGER_ID)).toBe(false);
    expect(hierarchyService.mayActOn(hrManager, HR_EXECUTIVE_ID)).toBe(true);
    repository.ranksOf.mockClear();
    await hierarchyService.assertMayActOn(hrManager, [HR_EXECUTIVE_ID], 'edit');
    expect(repository.ranksOf).toHaveBeenCalledTimes(1);
  });

  it('offers a picker only the people the viewer may act on', async () => {
    expect([...await hierarchyService.actableIds(hrExecutive, [HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID])]).toEqual([EMPLOYEE_ID]);
    expect([...await hierarchyService.actableIds(hrManager, [HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID])]).toEqual([HR_EXECUTIVE_ID, EMPLOYEE_ID]);
  });
});

describe('deciding an attendance request', () => {
  const waiting = (employeeId: number) => ({ employee_id: employeeId, kind: 'time_correction', status: 'requested' }) as never;

  it('an HR executive decides an employee’s request, not another HR executive’s or the HR manager’s', async () => {
    await hierarchyService.preload([HR_EXECUTIVE_ID, HR_MANAGER_ID, EMPLOYEE_ID]);
    expect(mayDecide(hrExecutive, waiting(EMPLOYEE_ID))).toBe(true);
    expect(mayDecide(hrExecutive, waiting(HR_EXECUTIVE_ID))).toBe(false);
    expect(mayDecide(hrExecutive, waiting(HR_MANAGER_ID))).toBe(false);
  });

  it('the HR manager decides an HR executive’s request but not their own, and the Super Admin decides the HR manager’s', async () => {
    await hierarchyService.preload([HR_EXECUTIVE_ID, HR_MANAGER_ID]);
    expect(mayDecide(hrManager, waiting(HR_EXECUTIVE_ID))).toBe(true);
    expect(mayDecide(hrManager, waiting(HR_MANAGER_ID))).toBe(false);
    expect(mayDecide(admin, waiting(HR_MANAGER_ID))).toBe(true);
  });
});
