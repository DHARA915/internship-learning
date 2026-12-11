import { beforeEach, describe, expect, it, vi } from 'vitest';
import { leaveAttendanceRepository } from '../../../../src/repositories/leave/leave.attendance.repository.js';
import { leaveAttendanceService, type LeaveDay } from '../../../../src/services/leave/leave.attendance.service.js';
import { leaveCalendarService } from '../../../../src/services/leave/leave.calendar.service.js';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';

vi.mock('../../../../src/repositories/leave/leave.attendance.repository.js', () => ({ leaveAttendanceRepository: { companyOf: vi.fn(), weeklyOffs: vi.fn(), holidaysForAll: vi.fn() } }));
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => ({ leaveAttendanceService: { daysBetween: vi.fn() } }));
const repo = vi.mocked(leaveAttendanceRepository);
const leaveService = vi.mocked(leaveAttendanceService);

const access = (grants: Record<string, string>, employeeId: number | null = 9): ResolvedAccess => ({ employeeId, all: false, roles: [], grants: grants as never, fields: { personal: 'hidden', sensitive: 'hidden' } });
const CALENDAR = { 'leave.calendar.view': 'direct_reports' };
const day = (employeeId: number, date: string, patch: Partial<LeaveDay> = {}): LeaveDay => ({
  status: 'approved', date, employee_id: employeeId, employee_name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, leave_type: 'Annual Leave', payment: 'paid', part: 'full', ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  repo.companyOf.mockResolvedValue(1);
  repo.weeklyOffs.mockResolvedValue([{ weekday: 6, week_of_month: null, company_id: null }, { weekday: 7, week_of_month: null, company_id: null }]);
  repo.holidaysForAll.mockResolvedValue([{ name: 'Christmas Day', start_date: '2025-12-25', end_date: '2025-12-25', is_recurring: true, company_id: null }]);
  leaveService.daysBetween.mockResolvedValue([]);
});

describe('Leave calendar', () => {
  it('needs the calendar permission', async () => {
    await expect(leaveCalendarService.month(access({}), { month: '2026-12', view: 'own' })).rejects.toMatchObject({ statusCode: 403 });
    await expect(leaveCalendarService.day(access({}), { date: '2026-12-25', view: 'own' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('shows company holidays and weekly offs on their dates, even with no leave', async () => {
    const month = await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'own' });
    expect(month.days.find((entry) => entry.date === '2026-12-25')).toMatchObject({ holidays: ['Christmas Day'], weekly_off: false, on_leave: 0 });
    expect(month.days.find((entry) => entry.date === '2026-12-26')).toMatchObject({ holidays: [], weekly_off: true });
    expect(month.days.find((entry) => entry.date === '2026-12-23')).toBeUndefined();
  });

  it('my cell names my leave and whether it is still waiting; a team cell counts the people', async () => {
    leaveService.daysBetween.mockResolvedValue([day(9, '2026-12-10', { status: 'requested', part: 'first_half' })]);
    const mine = await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'own' });
    expect(mine.days.find((entry) => entry.date === '2026-12-10')).toMatchObject({ on_leave: 0, waiting: 1, leave: { status: 'requested', leave_type: 'Annual Leave', part: 'first_half' } });
    leaveService.daysBetween.mockResolvedValue([day(9, '2026-12-10'), day(3, '2026-12-10'), day(4, '2026-12-10', { status: 'requested' })]);
    const team = await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team' });
    expect(team.days.find((entry) => entry.date === '2026-12-10')).toMatchObject({ on_leave: 2, waiting: 1, leave: null });
    const one = await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team', employee_id: 3 });
    expect(one.days.find((entry) => entry.date === '2026-12-10')?.leave).toMatchObject({ leave_type: 'Annual Leave' });
  });

  it('waiting leave of a team is shown only to someone who may see leave requests', async () => {
    await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team' });
    expect(leaveService.daysBetween).toHaveBeenLastCalledWith('2026-12-01', '2026-12-31', expect.objectContaining({ view: 'team' }), ['approved']);
    await leaveCalendarService.month(access({ ...CALENDAR, 'leave.leave_request.view': 'direct_reports' }), { month: '2026-12', view: 'team' });
    expect(leaveService.daysBetween).toHaveBeenLastCalledWith('2026-12-01', '2026-12-31', expect.anything(), ['approved', 'requested']);
    await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'own' });
    expect(leaveService.daysBetween).toHaveBeenLastCalledWith('2026-12-01', '2026-12-31', expect.objectContaining({ view: 'own' }), ['approved', 'requested']);
  });

  it('passes the employee and department filters on', async () => {
    await leaveCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team', employee_id: 3, department_id: 2 });
    expect(leaveService.daysBetween).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), expect.objectContaining({ employeeId: 3, departmentId: 2 }), expect.anything());
  });

  it('one day lists who is on leave, with the holiday of the day', async () => {
    leaveService.daysBetween.mockResolvedValue([day(9, '2026-12-25')]);
    const detail = await leaveCalendarService.day(access(CALENDAR), { date: '2026-12-25', view: 'team' });
    expect(detail).toMatchObject({ date: '2026-12-25', holidays: ['Christmas Day'], weekly_off: false });
    expect(detail.entries).toEqual([{ employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null }, leave: { status: 'approved', leave_type: 'Annual Leave', payment: 'paid', part: 'full' } }]);
  });

  it('a login with no employee profile (Super Admin) still sees the company calendar', async () => {
    await leaveCalendarService.month(access({ 'leave.calendar.view': 'all' }, null), { month: '2026-12', view: 'team' });
    expect(repo.companyOf).not.toHaveBeenCalled();
  });
});
