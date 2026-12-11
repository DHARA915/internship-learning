import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLeaveToShift } from '../../../../src/utils/attendanceEngine.js';
import { leaveAttendanceRepository } from '../../../../src/repositories/leave/leave.attendance.repository.js';
import { leaveAttendanceService } from '../../../../src/services/leave/leave.attendance.service.js';

vi.mock('../../../../src/repositories/leave/leave.attendance.repository.js', () => ({ leaveAttendanceRepository: { approvedLeave: vi.fn(), weeklyOffs: vi.fn(), holidaysForAll: vi.fn() } }));
const repo = vi.mocked(leaveAttendanceRepository);

const SHIFT = { shift_start: new Date('2027-03-01T09:00:00Z'), shift_end: new Date('2027-03-01T17:00:00Z'), minimum_minutes: 480 };

describe('applyLeaveToShift', () => {
  it('leaves the day alone when there is no leave or no shift', () => {
    expect(applyLeaveToShift(SHIFT, null)).toBe(SHIFT);
    const noShift = { shift_start: null, shift_end: null, minimum_minutes: 0 };
    expect(applyLeaveToShift(noShift, 'first_half')).toBe(noShift);
  });
  it('morning leave starts the shift at its middle and halves the minimum', () => {
    expect(applyLeaveToShift(SHIFT, 'first_half')).toEqual({ shift_start: new Date('2027-03-01T13:00:00Z'), shift_end: SHIFT.shift_end, minimum_minutes: 240 });
  });
  it('afternoon leave ends the shift at its middle and halves the minimum', () => {
    expect(applyLeaveToShift(SHIFT, 'second_half')).toEqual({ shift_start: SHIFT.shift_start, shift_end: new Date('2027-03-01T13:00:00Z'), minimum_minutes: 240 });
  });
  it('a full day of leave judges nothing: no late, short or overtime', () => {
    expect(applyLeaveToShift(SHIFT, 'full')).toEqual({ shift_start: null, shift_end: null, minimum_minutes: 0 });
  });
});

describe('leaveAttendanceService', () => {
  const REQUEST = {
    status: 'approved' as const, employee_id: 9, employee_name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null, company_id: null, leave_type: 'Annual Leave', payment: 'paid' as const,
    exclude_company_leaves: true, exclude_holidays: true, start_date: '2027-03-04', end_date: '2027-03-08', start_breakdown: 'full' as const, end_breakdown: 'first_half' as const,
  };
  beforeEach(() => {
    vi.clearAllMocks();
    repo.approvedLeave.mockResolvedValue([REQUEST]);
    repo.weeklyOffs.mockResolvedValue([{ weekday: 6, week_of_month: null, company_id: null }, { weekday: 7, week_of_month: null, company_id: null }]);
    repo.holidaysForAll.mockResolvedValue([]);
  });

  it('lists the dates that count as leave, skipping the weekend inside the leave, with the part of each day', async () => {
    const days = await leaveAttendanceService.daysBetween('2027-03-01', '2027-03-31', { employeeIds: [9] });
    expect(days.map((day) => [day.date, day.part])).toEqual([['2027-03-04', 'full'], ['2027-03-05', 'full'], ['2027-03-08', 'first_half']]);
  });
  it('keeps the weekend when the leave type counts weekly offs', async () => {
    repo.approvedLeave.mockResolvedValue([{ ...REQUEST, exclude_company_leaves: false }]);
    expect((await leaveAttendanceService.daysBetween('2027-03-01', '2027-03-31', { employeeIds: [9] })).map((day) => day.date)).toEqual(['2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07', '2027-03-08']);
  });
  it('skips a company holiday inside the leave', async () => {
    repo.holidaysForAll.mockResolvedValue([{ name: 'Founders Day', start_date: '2027-03-05', end_date: '2027-03-05', is_recurring: false, company_id: null }]);
    expect((await leaveAttendanceService.daysBetween('2027-03-01', '2027-03-31', { employeeIds: [9] })).map((day) => day.date)).toEqual(['2027-03-04', '2027-03-08']);
  });
  it('only returns the dates asked for', async () => {
    expect((await leaveAttendanceService.daysBetween('2027-03-05', '2027-03-05', { employeeIds: [9] })).map((day) => day.date)).toEqual(['2027-03-05']);
  });
  it('a company’s weekly off does not apply to an employee of another company', async () => {
    repo.weeklyOffs.mockResolvedValue([{ weekday: 5, week_of_month: null, company_id: 2 }]);
    repo.approvedLeave.mockResolvedValue([{ ...REQUEST, company_id: 1, exclude_company_leaves: true, end_date: '2027-03-05', end_breakdown: 'full' }]);
    expect((await leaveAttendanceService.daysBetween('2027-03-01', '2027-03-31', { employeeIds: [9] })).map((day) => day.date)).toEqual(['2027-03-04', '2027-03-05']);
  });
  it('one employee on one date: their leave, or null', async () => {
    expect((await leaveAttendanceService.on(9, '2027-03-04'))?.leave_type).toBe('Annual Leave');
    repo.approvedLeave.mockResolvedValue([]);
    expect(await leaveAttendanceService.on(9, '2027-03-04')).toBeNull();
  });
});
