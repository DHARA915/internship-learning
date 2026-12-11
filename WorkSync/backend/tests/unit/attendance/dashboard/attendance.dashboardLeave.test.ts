import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
const mocks = vi.hoisted(() => ({
  day: { attendanceDayRepository: { todayStats: vi.fn(), monthTotals: vi.fn(), rangeStats: vi.fn(), countWithDay: vi.fn() } },
  request: { attendanceRequestRepository: { openCount: vi.fn() } },
  leave: { leaveAttendanceService: { daysBetween: vi.fn() } },
}));
vi.mock('../../../../src/repositories/attendance/attendance.day.repository.js', () => mocks.day);
vi.mock('../../../../src/repositories/attendance/attendance.request.repository.js', () => mocks.request);
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => mocks.leave);

const { attendanceDashboardService } = await import('../../../../src/services/attendance/attendance.dashboard.service.js');
const access = (grants: Record<string, string>, employeeId: number | null = 9): ResolvedAccess => ({ employeeId, all: false, roles: [], grants: grants as never, fields: { personal: 'hidden', sensitive: 'hidden' } });
const NOW = new Date('2026-12-10T10:00:00Z');
const onLeave = (employeeId: number) => ({ date: '2026-12-10', employee_id: employeeId, employee_name: 'X', badge_id: 'B', photo_url: null, leave_type: 'Annual Leave', payment: 'paid' as const, part: 'full' as const });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.day.attendanceDayRepository.todayStats.mockResolvedValue({ headcount: 10, present: 6, late: 0, running: 5, lateToday: [] });
  mocks.day.attendanceDayRepository.monthTotals.mockResolvedValue({});
  mocks.day.attendanceDayRepository.rangeStats.mockResolvedValue([]);
  mocks.request.attendanceRequestRepository.openCount.mockResolvedValue(0);
});

describe('Attendance dashboard and leave', () => {
  it('people on leave who did not check in are not "not checked in"', async () => {
    mocks.leave.leaveAttendanceService.daysBetween.mockResolvedValue([onLeave(1), onLeave(2), onLeave(3)]);
    mocks.day.attendanceDayRepository.countWithDay.mockResolvedValue(1); // one of the three came in anyway
    const data = await attendanceDashboardService.get(access({ 'attendance.dashboard.view': 'direct_reports', 'attendance.request.approve': 'direct_reports' }), { view: 'team' }, NOW);
    expect(data.today).toMatchObject({ on_leave: 3, present: 6, not_checked_in: 10 - 6 - 2 });
  });

  it('never goes below zero', async () => {
    mocks.leave.leaveAttendanceService.daysBetween.mockResolvedValue(Array.from({ length: 9 }, (_, index) => onLeave(index + 1)));
    mocks.day.attendanceDayRepository.countWithDay.mockResolvedValue(0);
    expect((await attendanceDashboardService.get(access({ 'attendance.dashboard.view': 'all', 'attendance.request.approve': 'all' }), { view: 'team' }, NOW)).today.not_checked_in).toBe(0);
  });

  it('my own view says when I am on leave today', async () => {
    mocks.leave.leaveAttendanceService.daysBetween.mockResolvedValue([onLeave(9)]);
    mocks.day.attendanceDayRepository.countWithDay.mockResolvedValue(0);
    const data = await attendanceDashboardService.get(access({ 'attendance.dashboard.view': 'own' }), { view: 'own' }, NOW);
    expect(data.today.my_leave).toEqual({ leave_type: 'Annual Leave', payment: 'paid', part: 'full' });
    expect(mocks.leave.leaveAttendanceService.daysBetween).toHaveBeenCalledWith('2026-12-10', '2026-12-10', expect.objectContaining({ view: 'own' }));
  });
});
