import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedAccess } from '../../../../src/types/access/access.types.js';
vi.mock('../../../../src/services/leave/leave.attendance.service.js', () => ({ leaveAttendanceService: { daysBetween: vi.fn(async () => []), on: vi.fn(async () => null) } }));

vi.hoisted(() => { process.env.COMPANY_TIMEZONE = 'UTC'; });
const repo = vi.hoisted(() => ({ attendanceCalendarRepository: { month: vi.fn(), day: vi.fn() } }));
vi.mock('../../../../src/repositories/attendance/attendance.calendar.repository.js', () => repo);

const { leaveAttendanceService } = await import('../../../../src/services/leave/leave.attendance.service.js');
const { attendanceCalendarService } = await import('../../../../src/services/attendance/attendance.calendar.service.js');
const access = (grants: Record<string, string>, employeeId: number | null = 9): ResolvedAccess => ({ employeeId, all: false, roles: [], grants: grants as never, fields: { personal: 'hidden', sensitive: 'hidden' } });
const CALENDAR = { 'attendance.calendar.view': 'direct_reports' };
const row = (patch: object = {}) => ({ date: '2026-12-08', confirmed: 1, worked_minutes: 480, first_in: new Date('2026-12-08T09:00:00Z'), last_out: new Date('2026-12-08T18:00:00Z'), approved_overtime_minutes: 0, ...patch });

beforeEach(() => { vi.clearAllMocks(); repo.attendanceCalendarRepository.month.mockResolvedValue([row()]); repo.attendanceCalendarRepository.day.mockResolvedValue([]); });

describe('Attendance calendar service', () => {
  it('needs the calendar permission', async () => {
    await expect(attendanceCalendarService.month(access({}), { month: '2026-12', view: 'own' })).rejects.toMatchObject({ statusCode: 403 });
    await expect(attendanceCalendarService.day(access({}), { date: '2026-12-08', view: 'own' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('asks for the whole month, with the viewer’s scope, and passes the filters on', async () => {
    await attendanceCalendarService.month(access(CALENDAR), { month: '2026-02', view: 'team', department_id: 4 });
    expect(repo.attendanceCalendarRepository.month).toHaveBeenCalledWith('2026-02-01', '2026-02-28', 'team', expect.objectContaining({ scope: 'direct_reports', employeeId: 9 }), expect.objectContaining({ department_id: 4 }));
    await attendanceCalendarService.month(access(CALENDAR), { month: '2028-02', view: 'own' });
    expect(repo.attendanceCalendarRepository.month).toHaveBeenLastCalledWith('2028-02-01', '2028-02-29', 'own', expect.anything(), expect.anything());
  });

  it('my days show my times; the team’s days show only counts and hours (several people on one date have no single time)', async () => {
    const mine = await attendanceCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'own' });
    expect(mine.days[0]).toMatchObject({ date: '2026-12-08', confirmed: 1, check_in_time: '09:00', check_out_time: '18:00' });
    repo.attendanceCalendarRepository.month.mockResolvedValue([row({ confirmed: 5, worked_minutes: 2400 })]);
    const team = await attendanceCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team' });
    expect(team.days[0]).toMatchObject({ confirmed: 5, worked_minutes: 2400, check_in_time: null, check_out_time: null });
  });

  it('one chosen employee’s days (team view) show their times, and one day lists who worked it', async () => {
    const one = await attendanceCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team', employee_id: 3 });
    expect(one.days[0]).toMatchObject({ check_in_time: '09:00', check_out_time: '18:00' });
    repo.attendanceCalendarRepository.day.mockResolvedValue([{ employee_id: 3, employee_name: 'Priya Raman', badge_id: 'EMP0003', photo_url: null, shift_name: 'Regular', first_in: new Date('2026-12-08T09:00:00Z'), last_out: new Date('2026-12-08T18:00:00Z'), worked_minutes: 480, break_minutes: 30, late_minutes: 0, early_out_minutes: 0, short_minutes: 0, approved_overtime_minutes: 0 }]);
    const detail = await attendanceCalendarService.day(access(CALENDAR), { date: '2026-12-08', view: 'team' });
    expect(detail.entries[0]).toMatchObject({ employee: { name: 'Priya Raman' }, check_in_time: '09:00', check_out_time: '18:00', worked_minutes: 480 });
  });
});

describe('leave on the calendar', () => {
  const leave = (employeeId: number, date: string) => ({ status: 'approved' as const, date, employee_id: employeeId, employee_name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, leave_type: 'Annual Leave', payment: 'paid' as const, part: 'full' as const });
  it('a date with leave but no confirmed day still gets a cell, with the leave on it', async () => {
    repo.attendanceCalendarRepository.month.mockResolvedValue([]);
    vi.mocked(leaveAttendanceService.daysBetween).mockResolvedValue([leave(9, '2026-12-09')]);
    const mine = await attendanceCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'own' });
    expect(mine.days).toEqual([expect.objectContaining({ date: '2026-12-09', confirmed: 0, on_leave: 1, leave: { leave_type: 'Annual Leave', payment: 'paid', part: 'full' } })]);
  });
  it('the team’s cell counts the people on leave and names no single leave', async () => {
    vi.mocked(leaveAttendanceService.daysBetween).mockResolvedValue([leave(9, '2026-12-08'), leave(3, '2026-12-08')]);
    const team = await attendanceCalendarService.month(access(CALENDAR), { month: '2026-12', view: 'team' });
    expect(team.days[0]).toMatchObject({ date: '2026-12-08', confirmed: 1, on_leave: 2, leave: null });
  });
  it('a day lists who is on leave', async () => {
    vi.mocked(leaveAttendanceService.daysBetween).mockResolvedValue([leave(9, '2026-12-08')]);
    const detail = await attendanceCalendarService.day(access(CALENDAR), { date: '2026-12-08', view: 'team' });
    expect(detail.on_leave).toEqual([{ employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null }, leave: { leave_type: 'Annual Leave', payment: 'paid', part: 'full' } }]);
  });
});
