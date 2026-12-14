import { PERMISSION_KEYS } from '../../permissions/index.js';
import { eachDate, isHolidayOn, isWeeklyOff } from '../../utils/leaveCalendar.js';
import { accessService } from '../access/access.service.js';
import { leaveAttendanceRepository as repo, type LeaveStatus } from '../../repositories/leave/leave.attendance.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { LeaveCalendarDay, LeaveCalendarDayDetail, LeaveCalendarMonth } from '../../types/leave/leave.types.js';
import type { LeaveCalendarDayQuery, LeaveCalendarQuery } from '../../validators/leave/leave.calendar.validator.js';
import { leaveAttendanceService, type LeaveDay } from './leave.attendance.service.js';

const keys = PERMISSION_KEYS;
const lastDayOf = (month: string) => {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()).padStart(2, '0')}`;
};

/**
 * Leave → Calendar: a month, day by day. `own` is the viewer's leave; `team` is the people the calendar permission's scope reaches, without the viewer.
 * Approved leave always shows; leave still waiting for a decision shows for your own leave, and for a team only to someone who may see leave requests.
 * Company holidays and weekly offs show on every date they fall on (the ones that apply to the viewer's company).
 */
export const leaveCalendarService = {
  /** One month of calendar cells: leave counts/status per day plus that day's holidays and weekly-off flag. */
  async month(access: ResolvedAccess, query: LeaveCalendarQuery): Promise<LeaveCalendarMonth> {
    accessService.require(access, keys.leaveCalendar.view);
    const from = `${query.month}-01`;
    const to = lastDayOf(query.month);
    const [leaveDays, calendar] = await Promise.all([this.leaveOf(access, query, from, to), this.companyCalendar(access, from, to)]);
    // A cell is one person's day when the view is "mine" or one employee is chosen.
    const single = query.view === 'own' || !!query.employee_id;
    const dates = [...new Set([...leaveDays.map((day) => day.date), ...calendar.keys()])].sort();
    return {
      month: query.month, view: query.view,
      days: dates.map((date): LeaveCalendarDay => {
        const onDate = leaveDays.filter((day) => day.date === date);
        const first = onDate[0];
        return {
          date, on_leave: new Set(onDate.filter((day) => day.status === 'approved').map((day) => day.employee_id)).size,
          waiting: new Set(onDate.filter((day) => day.status === 'requested').map((day) => day.employee_id)).size,
          leave: single && first ? { status: first.status, leave_type: first.leave_type, payment: first.payment, part: first.part } : null,
          holidays: calendar.get(date)?.holidays ?? [], weekly_off: calendar.get(date)?.weeklyOff ?? false,
        };
      }),
    };
  },

  /** One day's detail: its holidays/weekly-off status and who is on or waiting for leave. */
  async day(access: ResolvedAccess, query: LeaveCalendarDayQuery): Promise<LeaveCalendarDayDetail> {
    accessService.require(access, keys.leaveCalendar.view);
    const [leaveDays, calendar] = await Promise.all([this.leaveOf(access, query, query.date, query.date), this.companyCalendar(access, query.date, query.date)]);
    return {
      date: query.date, holidays: calendar.get(query.date)?.holidays ?? [], weekly_off: calendar.get(query.date)?.weeklyOff ?? false,
      entries: leaveDays.map((day) => ({
        employee: { id: day.employee_id, name: day.employee_name, badge_id: day.badge_id ?? '', photo_url: day.photo_url },
        leave: { status: day.status, leave_type: day.leave_type, payment: day.payment, part: day.part },
      })),
    };
  },

  /** The leave in the range for the view: approved, plus waiting leave where the viewer may see it. */
  async leaveOf(access: ResolvedAccess, query: { view: 'own' | 'team'; employee_id?: number; department_id?: number }, from: string, to: string): Promise<LeaveDay[]> {
    const ctx = accessService.require(access, keys.leaveCalendar.view);
    const statuses: LeaveStatus[] = query.view === 'own' || accessService.can(access, keys.leaveRequest.view) ? ['approved', 'requested'] : ['approved'];
    return leaveAttendanceService.daysBetween(from, to, { view: query.view, ctx, employeeId: query.employee_id, departmentId: query.department_id }, statuses);
  },

  /** Company holidays and weekly offs per date in the range, for the viewer's company. */
  async companyCalendar(access: ResolvedAccess, from: string, to: string): Promise<Map<string, { holidays: string[]; weeklyOff: boolean }>> {
    const companyId = access.employeeId ? await repo.companyOf(access.employeeId) : null;
    const [weeklyOffs, holidays] = await Promise.all([repo.weeklyOffs(), repo.holidaysForAll()]);
    const offs = weeklyOffs.filter((rule) => rule.company_id === null || rule.company_id === companyId);
    const mine = holidays.filter((holiday) => holiday.company_id === null || holiday.company_id === companyId);
    const byDate = new Map<string, { holidays: string[]; weeklyOff: boolean }>();
    for (const date of eachDate(from, to)) {
      const names = mine.filter((holiday) => isHolidayOn(date, holiday)).map((holiday) => holiday.name);
      const weeklyOff = isWeeklyOff(date, offs);
      if (names.length || weeklyOff) byDate.set(date, { holidays: names, weeklyOff });
    }
    return byDate;
  },
};
