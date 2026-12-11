import { eachDate, isHolidayOn, isWeeklyOff, partOn, type Breakdown } from '../../utils/leaveCalendar.js';
import { leaveAttendanceRepository as repo, type LeaveStatus, type LeaveWho } from '../../repositories/leave/leave.attendance.repository.js';

/** One person's approved leave on one date: what it is and which part of the day it takes. */
export interface LeaveDay { status: LeaveStatus; date: string; employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null; leave_type: string; payment: 'paid' | 'unpaid'; part: Breakdown }

/**
 * What Attendance asks of Leave. Leave stays the only source of truth: approved leave is read when it is needed, never copied into attendance rows, so
 * cancelling or changing leave needs no clean-up. A date counts as leave only when the leave type counts it (weekly offs and holidays are skipped when the
 * type says so, the same rule as counting the request's days).
 */
export const leaveAttendanceService = {
  async daysBetween(from: string, to: string, who: LeaveWho, statuses: LeaveStatus[] = ['approved']): Promise<LeaveDay[]> {
    const requests = await repo.approvedLeave(from, to, who, statuses);
    if (!requests.length) return [];
    const [weeklyOffs, holidays] = await Promise.all([repo.weeklyOffs(), repo.holidaysForAll()]);
    return requests.flatMap((request) => {
      const offs = weeklyOffs.filter((rule) => rule.company_id === null || rule.company_id === request.company_id);
      const companyHolidays = holidays.filter((holiday) => holiday.company_id === null || holiday.company_id === request.company_id);
      const span = { start: request.start_date, end: request.end_date, startBreakdown: request.start_breakdown, endBreakdown: request.end_breakdown };
      return eachDate(request.start_date > from ? request.start_date : from, request.end_date < to ? request.end_date : to).flatMap((date) => {
        if (request.exclude_company_leaves && isWeeklyOff(date, offs)) return [];
        if (request.exclude_holidays && companyHolidays.some((holiday) => isHolidayOn(date, holiday))) return [];
        const part = partOn(span, date);
        return part ? [{ status: request.status, date, employee_id: request.employee_id, employee_name: request.employee_name, badge_id: request.badge_id, photo_url: request.photo_url, leave_type: request.leave_type, payment: request.payment, part }] : [];
      });
    });
  },

  /** The leave one employee has on one date (null when none). */
  async on(employeeId: number, date: string): Promise<LeaveDay | null> {
    return (await this.daysBetween(date, date, { employeeIds: [employeeId] }))[0] ?? null;
  },
};
