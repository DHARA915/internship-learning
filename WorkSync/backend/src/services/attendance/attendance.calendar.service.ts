import { PERMISSION_KEYS } from '../../permissions/index.js';
import { partsOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import { attendanceCalendarRepository as repo } from '../../repositories/attendance/attendance.calendar.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { CalendarDayDetail, CalendarMonth } from '../../types/attendance/attendance.types.js';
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
  async month(access: ResolvedAccess, query: CalendarQuery): Promise<CalendarMonth> {
    const ctx = accessService.require(access, PERMISSION_KEYS.attendanceCalendar.view);
    const rows = await repo.month(`${query.month}-01`, lastDayOf(query.month), query.view, ctx, query);
    // A cell is one person's day when the view is "mine" or one employee is chosen: then it can show their times.
    const single = query.view === 'own' || !!query.employee_id;
    return {
      month: query.month, view: query.view,
      days: rows.map((row) => ({
        date: row.date, confirmed: row.confirmed, worked_minutes: row.worked_minutes, approved_overtime_minutes: row.approved_overtime_minutes, credit_days: row.credit_days, day_credit: single && row.confirmed === 1 ? row.day_credit : null,
        check_in_time: single && row.confirmed === 1 ? hm(row.first_in) : null, check_out_time: single && row.confirmed === 1 ? hm(row.last_out) : null,
      })),
    };
  },

  async day(access: ResolvedAccess, query: CalendarDayQuery): Promise<CalendarDayDetail> {
    const ctx = accessService.require(access, PERMISSION_KEYS.attendanceCalendar.view);
    const rows = await repo.day(query.date, query.view, ctx, query);
    return {
      date: query.date,
      entries: rows.map((row) => ({
        employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url }, shift: row.shift_name,
        check_in_time: hm(row.first_in), check_out_time: hm(row.last_out), worked_minutes: row.worked_minutes, break_minutes: row.break_minutes, late_minutes: row.late_minutes,
        early_out_minutes: row.early_out_minutes, short_minutes: row.short_minutes, approved_overtime_minutes: row.approved_overtime_minutes, day_credit: row.day_credit,
      })),
    };
  },
};
