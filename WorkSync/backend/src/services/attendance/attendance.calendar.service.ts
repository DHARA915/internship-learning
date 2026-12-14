import { PERMISSION_KEYS } from '../../permissions/index.js';
import { partsOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { leaveAttendanceService } from '../leave/leave.attendance.service.js';
import { attendanceCalendarRepository as repo } from '../../repositories/attendance/attendance.calendar.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { CalendarDay, CalendarDayDetail, CalendarMonth, LeaveMark } from '../../types/attendance/attendance.types.js';
import type { CalendarDayQuery, CalendarQuery } from '../../validators/attendance/attendance.calendar.validator.js';

const hm = (instant: Date | null) => (instant ? partsOf(instant).time.slice(0, 5) : null);
const lastDayOf = (month: string) => {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()).padStart(2, '0')}`;
};

/**
 * Attendance → Calendar: only Confirmed days, day by day. `own` is the viewer's days; `team` is the people the calendar permission's
 * scope reaches, without the viewer. A viewer whose scope is only their own gets nothing for `team`; a login with no employee profile
 * (Super Admin) has no own days. Pending days never show: they appear once a manager or HR confirms them.
 */
export const attendanceCalendarService = {
  /** One month of calendar cells: Confirmed-day totals and who is on leave, per date. */
  async month(access: ResolvedAccess, query: CalendarQuery): Promise<CalendarMonth> {
    const ctx = accessService.require(access, PERMISSION_KEYS.attendanceCalendar.view);
    const filters = { employeeId: query.employee_id, departmentId: query.department_id };
    const [rows, leaveDays] = await Promise.all([
      repo.month(`${query.month}-01`, lastDayOf(query.month), query.view, ctx, query),
      leaveAttendanceService.daysBetween(`${query.month}-01`, lastDayOf(query.month), { view: query.view, ctx, ...filters }),
    ]);
    // A cell is one person's day when the view is "mine" or one employee is chosen: then it can show their times.
    const single = query.view === 'own' || !!query.employee_id;
    const mark = (leave: { leave_type: string; payment: 'paid' | 'unpaid'; part: LeaveMark['part'] }): LeaveMark => ({ leave_type: leave.leave_type, payment: leave.payment, part: leave.part });
    const cell = (date: string): CalendarDay => {
      const row = rows.find((candidate) => candidate.date === date);
      const onLeave = leaveDays.filter((day) => day.date === date);
      return {
        date, confirmed: row?.confirmed ?? 0, worked_minutes: row?.worked_minutes ?? 0, approved_overtime_minutes: row?.approved_overtime_minutes ?? 0, credit_days: row?.credit_days ?? 0,
        day_credit: single && row?.confirmed === 1 ? row.day_credit : null,
        check_in_time: single && row?.confirmed === 1 ? hm(row.first_in) : null, check_out_time: single && row?.confirmed === 1 ? hm(row.last_out) : null,
        on_leave: new Set(onLeave.map((day) => day.employee_id)).size, leave: single && onLeave[0] ? mark(onLeave[0]) : null,
      };
    };
    // Dates with a Confirmed day or somebody on leave.
    const dates = [...new Set([...rows.map((row) => row.date), ...leaveDays.map((day) => day.date)])].sort();
    return { month: query.month, view: query.view, days: dates.map(cell) };
  },

  /** One day's detail: everyone's entry for that date plus who is on leave. */
  async day(access: ResolvedAccess, query: CalendarDayQuery): Promise<CalendarDayDetail> {
    const ctx = accessService.require(access, PERMISSION_KEYS.attendanceCalendar.view);
    const [rows, leaveDays] = await Promise.all([
      repo.day(query.date, query.view, ctx, query),
      leaveAttendanceService.daysBetween(query.date, query.date, { view: query.view, ctx, employeeId: query.employee_id, departmentId: query.department_id }),
    ]);
    return {
      date: query.date,
      on_leave: leaveDays.map((day) => ({ employee: { id: day.employee_id, name: day.employee_name, badge_id: day.badge_id ?? '', photo_url: day.photo_url }, leave: { leave_type: day.leave_type, payment: day.payment, part: day.part } })),
      entries: rows.map((row) => ({
        employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url }, shift: row.shift_name,
        check_in_time: hm(row.first_in), check_out_time: hm(row.last_out), worked_minutes: row.worked_minutes, break_minutes: row.break_minutes, late_minutes: row.late_minutes,
        early_out_minutes: row.early_out_minutes, short_minutes: row.short_minutes, approved_overtime_minutes: row.approved_overtime_minutes, day_credit: row.day_credit,
      })),
    };
  },
};
