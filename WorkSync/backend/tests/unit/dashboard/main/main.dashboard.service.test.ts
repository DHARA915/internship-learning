import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';

const mocks = vi.hoisted(() => {
  const service = () => ({ get: vi.fn() });
  return { employee: service(), attendance: service(), leave: service(), asset: service(), payroll: service(), recruitment: service(), project: service(), repo: { birthdaysOn: vi.fn(), assetCategories: vi.fn() } };
});
vi.mock('../../../../src/services/employee/employee.dashboard.service.js', () => ({ employeeDashboardService: mocks.employee }));
vi.mock('../../../../src/services/attendance/attendance.dashboard.service.js', () => ({ attendanceDashboardService: mocks.attendance }));
vi.mock('../../../../src/services/leave/leave.dashboard.service.js', () => ({ leaveDashboardService: mocks.leave }));
vi.mock('../../../../src/services/asset/asset.dashboard.service.js', () => ({ assetDashboardService: mocks.asset }));
vi.mock('../../../../src/services/payroll/payroll.dashboard.service.js', () => ({ payrollDashboardService: mocks.payroll }));
vi.mock('../../../../src/services/recruitment/recruitment.dashboard.service.js', () => ({ recruitmentDashboardService: mocks.recruitment }));
vi.mock('../../../../src/services/project/project.dashboard.service.js', () => ({ projectDashboardService: mocks.project }));
vi.mock('../../../../src/repositories/dashboard/main.dashboard.repository.js', () => ({ mainDashboardRepository: mocks.repo }));

const { mainDashboardService, upcomingDays } = await import('../../../../src/services/dashboard/main.dashboard.service.js');

const MODULES = ['attendance', 'leave', 'asset', 'payroll', 'recruitment', 'project'];
const NOW = new Date('2026-12-22T09:00:00Z');
const accessOf = (scope: string, personal: 'hidden' | 'view' = 'hidden', extra: Record<string, string> = {}): ResolvedAccess => ({
  employeeId: 9, all: false, roles: [], fields: { personal, sensitive: 'hidden' },
  grants: { 'employee.dashboard.view': scope, ...Object.fromEntries(MODULES.map((module) => [`${module}.dashboard.view`, scope])), ...extra } as never,
});
const person = (id: number, name: string, monthDay: string) => ({ id, name, photo_url: null, department: 'Sales', month_day: monthDay });

beforeEach(() => {
  vi.clearAllMocks();
  for (const name of ['employee', 'attendance', 'leave', 'asset', 'payroll', 'recruitment', 'project'] as const) mocks[name].get.mockResolvedValue({ from: name });
  mocks.repo.birthdaysOn.mockResolvedValue([]);
  mocks.repo.assetCategories.mockResolvedValue([{ name: 'Laptop', count: 15 }]);
});

describe('Main Dashboard', () => {
  it('company: passes every module on as it is, asking each for the whole company', async () => {
    const data = await mainDashboardService.get(accessOf('all', 'view', { 'asset.asset.view': 'all' }), NOW);
    expect(data).toMatchObject({
      view: 'company', employee: { from: 'employee' }, attendance: { from: 'attendance' }, leave: { from: 'leave' }, assets: { from: 'asset' }, payroll: { from: 'payroll' }, recruitment: { from: 'recruitment' }, project: { from: 'project' },
      asset_categories: [{ name: 'Laptop', count: 15 }],
    });
    expect(mocks.attendance.get).toHaveBeenCalledWith(expect.anything(), { view: 'team' });
    expect(mocks.payroll.get).toHaveBeenCalledWith(expect.anything(), { view: 'company' });
  });

  it('team: the team in every module, but only their own pay, and never recruitment or the stock', async () => {
    const data = await mainDashboardService.get(accessOf('direct_reports', 'hidden', { 'asset.asset.view': 'all' }), NOW);
    expect(data).toMatchObject({ view: 'team', recruitment: null, asset_categories: null });
    expect(mocks.leave.get).toHaveBeenCalledWith(expect.anything(), { view: 'team' });
    expect(mocks.payroll.get).toHaveBeenCalledWith(expect.anything(), { view: 'own' });
    expect(mocks.recruitment.get).not.toHaveBeenCalled();
    expect(mocks.repo.assetCategories).not.toHaveBeenCalled();
  });

  it('personal: asks every module for the viewer\'s own view', async () => {
    const data = await mainDashboardService.get(accessOf('own', 'view'), NOW);
    expect(data).toMatchObject({ view: 'personal', birthdays: null });
    for (const module of [mocks.attendance, mocks.leave, mocks.asset, mocks.payroll, mocks.project]) expect(module.get).toHaveBeenCalledWith(expect.anything(), { view: 'own' });
  });

  it('a module the viewer may not open is null and is not asked', async () => {
    const access = accessOf('all');
    delete (access.grants as Record<string, string>)['payroll.dashboard.view'];
    expect(await mainDashboardService.get(access, NOW)).toMatchObject({ payroll: null, asset_categories: null });
    expect(mocks.payroll.get).not.toHaveBeenCalled();
  });

  it('birthdays: only when the role may see personal details', async () => {
    expect((await mainDashboardService.get(accessOf('direct_reports', 'hidden'), NOW)).birthdays).toBeNull();
    expect(mocks.repo.birthdaysOn).not.toHaveBeenCalled();
    expect((await mainDashboardService.get(accessOf('direct_reports', 'view'), NOW)).birthdays).toEqual({ total: 0, rows: [] });
    expect(mocks.repo.birthdaysOn).toHaveBeenCalledWith(expect.arrayContaining(['12-22', '01-21']), { scope: 'direct_reports', employeeId: 9 });
  });

  it('birthdays: soonest first over the new year, eight at most, with no date of birth in the answer', async () => {
    mocks.repo.birthdaysOn.mockResolvedValue([person(1, 'Emily', '01-01'), person(2, 'Fatima', '12-24'), person(3, 'Adam', '12-24'), ...Array.from({ length: 7 }, (_, index) => person(10 + index, `P${index}`, '01-05'))]);
    const { birthdays } = await mainDashboardService.get(accessOf('all', 'view'), NOW);
    expect(birthdays!.total).toBe(10);
    expect(birthdays!.rows).toHaveLength(8);
    expect(birthdays!.rows.slice(0, 3)).toEqual([
      { id: 3, name: 'Adam', photo_url: null, department: 'Sales', date: '2026-12-24', days_left: 2 }, { id: 2, name: 'Fatima', photo_url: null, department: 'Sales', date: '2026-12-24', days_left: 2 },
      { id: 1, name: 'Emily', photo_url: null, department: 'Sales', date: '2027-01-01', days_left: 10 },
    ]);
  });

  it('someone born on 29 February celebrates on the 28th, or on the day itself in a leap year', () => {
    expect(upcomingDays('2027-02-20', 30).get('02-29')).toEqual({ date: '2027-02-28', days_left: 8 });
    expect(upcomingDays('2028-02-20', 30).get('02-29')).toEqual({ date: '2028-02-29', days_left: 9 });
  });
});
