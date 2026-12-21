import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';

const mocks = vi.hoisted(() => ({
  attendance: { attendanceDashboardService: { get: vi.fn() } },
  leave: { leaveDashboardService: { get: vi.fn() } },
  asset: { assetDashboardService: { get: vi.fn() } },
  payroll: { payrollDashboardService: { get: vi.fn() } },
  recruitment: { recruitmentDashboardService: { get: vi.fn() } },
  project: { projectDashboardService: { get: vi.fn() } },
}));
vi.mock('../../../../src/services/attendance/attendance.dashboard.service.js', () => mocks.attendance);
vi.mock('../../../../src/services/leave/leave.dashboard.service.js', () => mocks.leave);
vi.mock('../../../../src/services/asset/asset.dashboard.service.js', () => mocks.asset);
vi.mock('../../../../src/services/payroll/payroll.dashboard.service.js', () => mocks.payroll);
vi.mock('../../../../src/services/recruitment/recruitment.dashboard.service.js', () => mocks.recruitment);
vi.mock('../../../../src/services/project/project.dashboard.service.js', () => mocks.project);

const { moduleCards } = await import('../../../../src/services/employee/employee.dashboard.modules.js');

const access = (grants: Record<string, string>): ResolvedAccess => ({ employeeId: 9, all: false, roles: [], grants: grants as never, fields: { personal: 'hidden', sensitive: 'hidden' } });

beforeEach(() => vi.clearAllMocks());

describe('Employee Dashboard: cross-module headline cards', () => {
  it('only one card per module the viewer actually holds the dashboard permission for', async () => {
    mocks.leave.leaveDashboardService.get.mockResolvedValue({ view: 'own', balances: [{ available_days: 4 }] });
    mocks.project.projectDashboardService.get.mockResolvedValue({ view: 'own', tasks: { total: 2 }, overdue_tasks: 0 });
    const cards = await moduleCards(access({ 'leave.dashboard.view': 'own', 'project.dashboard.view': 'own' }), 'personal');
    expect(cards.map((card) => card.key)).toEqual(['leave', 'project']);
    expect(mocks.attendance.attendanceDashboardService.get).not.toHaveBeenCalled();
    expect(mocks.recruitment.recruitmentDashboardService.get).not.toHaveBeenCalled();
  });

  it('personal view: each module\'s own-scope numbers, asking every module for its "own" view', async () => {
    mocks.attendance.attendanceDashboardService.get.mockResolvedValue({ view: 'own', month: { worked_minutes: 600, late_days: 2 } });
    mocks.leave.leaveDashboardService.get.mockResolvedValue({ view: 'own', balances: [{ available_days: 4 }, { available_days: 3 }] });
    mocks.asset.assetDashboardService.get.mockResolvedValue({ view: 'own', holding: { units: 2 } });
    mocks.payroll.payrollDashboardService.get.mockResolvedValue({ view: 'own', own: { latest: { net: 4500, period_start: '2026-11-01' } }, company: null });
    mocks.project.projectDashboardService.get.mockResolvedValue({ view: 'own', tasks: { total: 5 }, overdue_tasks: 1 });
    const grants = { 'attendance.dashboard.view': 'own', 'leave.dashboard.view': 'own', 'asset.dashboard.view': 'own', 'payroll.dashboard.view': 'own', 'project.dashboard.view': 'own' };
    const cards = await moduleCards(access(grants), 'personal');
    expect(cards).toEqual([
      { key: 'attendance', label: 'Hours This Month', value: '10h', hint: '2 late day(s)', to: '/attendance/dashboard' },
      { key: 'leave', label: 'Leave Balance', value: '7', hint: 'days available', to: '/leave/dashboard' },
      { key: 'assets', label: 'My Assets', value: '2', hint: 'currently held', to: '/assets/dashboard' },
      { key: 'payroll', label: 'Latest Payslip', value: '$4,500', hint: 'For 2026-11', to: '/payroll/dashboard' },
      { key: 'project', label: 'My Tasks', value: '5', hint: '1 overdue', to: '/project/dashboard' },
    ]);
    expect(mocks.attendance.attendanceDashboardService.get).toHaveBeenCalledWith(expect.anything(), { view: 'own' });
    expect(mocks.payroll.payrollDashboardService.get).toHaveBeenCalledWith(expect.anything(), { view: 'own' });
  });

  it('a payslip not yet made shows a placeholder, not a crash', async () => {
    mocks.payroll.payrollDashboardService.get.mockResolvedValue({ view: 'own', own: { latest: null }, company: null });
    const cards = await moduleCards(access({ 'payroll.dashboard.view': 'own' }), 'personal');
    expect(cards).toEqual([{ key: 'payroll', label: 'Latest Payslip', value: '—', hint: 'No payslip yet', to: '/payroll/dashboard' }]);
  });

  it('team view: asks every module for "team", Payroll stays on its own clamp, Recruitment never shows', async () => {
    mocks.attendance.attendanceDashboardService.get.mockResolvedValue({ view: 'team', today: { present: 8, headcount: 10, late: 1 }, pending: { attendance_requests: 2, overtime_requests: 1 } });
    mocks.leave.leaveDashboardService.get.mockResolvedValue({ view: 'team', on_leave_today: { count: 3 }, waiting_requests: 4 });
    mocks.asset.assetDashboardService.get.mockResolvedValue({ view: 'team', waiting_requests: 2 });
    mocks.payroll.payrollDashboardService.get.mockResolvedValue({ view: 'own', own: { latest: { net: 3000, period_start: '2026-11-01' } }, company: null });
    mocks.project.projectDashboardService.get.mockResolvedValue({ view: 'team', projects: { active: 4 }, overdue_tasks: 6 });
    const grants = {
      'attendance.dashboard.view': 'direct_reports', 'leave.dashboard.view': 'direct_reports', 'asset.dashboard.view': 'direct_reports',
      'payroll.dashboard.view': 'own', 'recruitment.dashboard.view': 'all', 'project.dashboard.view': 'own',
    };
    const cards = await moduleCards(access(grants), 'team');
    expect(cards).toEqual([
      { key: 'attendance', label: 'Present Today', value: '8/10', hint: '1 late · 3 waiting', to: '/attendance/dashboard' },
      { key: 'leave', label: 'On Leave Today', value: '3', hint: '4 request(s) waiting', to: '/leave/dashboard' },
      { key: 'assets', label: 'Asset Requests', value: '2', hint: 'waiting for a decision', to: '/assets/dashboard' },
      { key: 'payroll', label: 'Latest Payslip', value: '$3,000', hint: 'For 2026-11', to: '/payroll/dashboard' },
      { key: 'project', label: 'Active Projects', value: '4', hint: '6 overdue task(s)', to: '/project/dashboard' },
    ]);
    expect(mocks.recruitment.recruitmentDashboardService.get).not.toHaveBeenCalled();
    expect(mocks.payroll.payrollDashboardService.get).toHaveBeenCalledWith(expect.anything(), { view: 'own' });
  });

  it('company view: Recruitment shows and Payroll asks for "company"', async () => {
    mocks.payroll.payrollDashboardService.get.mockResolvedValue({ view: 'company', own: null, company: { totals: { net: 120_000, payslips: 40 }, month: '2026-11' } });
    mocks.recruitment.recruitmentDashboardService.get.mockResolvedValue({ open_jobs: { open: 5 }, applications: { this_month: 12 } });
    const cards = await moduleCards(access({ 'payroll.dashboard.view': 'all', 'recruitment.dashboard.view': 'all' }), 'company');
    expect(cards).toEqual([
      { key: 'payroll', label: 'Net Pay This Month', value: '$120,000', hint: '40 payslip(s) · 2026-11', to: '/payroll/dashboard' },
      { key: 'recruitment', label: 'Open Jobs', value: '5', hint: '12 application(s) this month', to: '/recruitment/dashboard' },
    ]);
    expect(mocks.payroll.payrollDashboardService.get).toHaveBeenCalledWith(expect.anything(), { view: 'company' });
    expect(mocks.recruitment.recruitmentDashboardService.get).toHaveBeenCalledWith(expect.anything());
  });
});
