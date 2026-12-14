import { PERMISSION_KEYS } from '../../permissions/index.js';
import { dayOf } from '../../utils/companyTime.js';
import { addDays } from '../../utils/rotation.js';
import { accessService } from '../access/access.service.js';
import { leaveAttendanceService } from '../leave/leave.attendance.service.js';
import { attendanceDayRepository as dayRepo } from '../../repositories/attendance/attendance.day.repository.js';
import { attendanceRequestRepository as requestRepo } from '../../repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DashboardData } from '../../types/attendance/attendance.types.js';
import type { DashboardQuery } from '../../validators/attendance/attendance.dashboard.validator.js';

const TREND_DAYS = 14;

/** Attendance → Dashboard: your own month, or (managers / HR) the team's today and month. */
export const attendanceDashboardService = {
  /** Today's counts, the month's totals, a 14-day trend and the number of requests waiting, for own or team view. */
  async get(access: ResolvedAccess, query: DashboardQuery, now = new Date()): Promise<DashboardData> {
    const ctx = accessService.require(access, PERMISSION_KEYS.attendanceDashboard.view);
    // A viewer whose scope is only their own sees their own numbers whatever the tab says.
    const view = query.view === 'team' && ctx.scope !== 'own' ? 'team' : 'own';
    const today = dayOf(now);
    const monthStart = `${today.slice(0, 8)}01`;
    const [stats, totals, trend, leaveToday] = await Promise.all([
      dayRepo.todayStats(today, view, ctx), dayRepo.monthTotals(monthStart, today, view, ctx), dayRepo.rangeStats(addDays(today, -(TREND_DAYS - 1)), today, view, ctx),
      leaveAttendanceService.daysBetween(today, today, { view, ctx }),
    ]);
    // People on leave are neither "present" nor "not checked in" unless they checked in anyway.
    const onLeaveIds = [...new Set(leaveToday.map((day) => day.employee_id))];
    const leaveWithoutDay = onLeaveIds.length - await dayRepo.countWithDay(today, onLeaveIds);
    const mine = view === 'own' ? leaveToday[0] : undefined;
    const mayDecide = accessService.can(access, PERMISSION_KEYS.attendanceRequest.approve);
    const requestCtx = view === 'own' ? { scope: 'own' as const, employeeId: access.employeeId } : accessService.require(access, PERMISSION_KEYS.attendanceRequest.approve);
    const [attendanceRequests, overtimeRequests] = view === 'own' || mayDecide
      ? await Promise.all([requestRepo.openCount(view, requestCtx, 'attendance'), requestRepo.openCount(view, requestCtx, 'overtime')]) : [0, 0];
    return {
      view,
      today: { date: today, headcount: stats.headcount, present: stats.present, late: stats.late, running: stats.running, not_checked_in: Math.max(0, stats.headcount - stats.present - leaveWithoutDay), on_leave: onLeaveIds.length,
        my_leave: mine ? { leave_type: mine.leave_type, payment: mine.payment, part: mine.part } : null, late_people: stats.lateToday },
      month: {
        from: monthStart, to: today, days: totals.days ?? 0, worked_minutes: totals.worked_minutes ?? 0, late_days: totals.late_days ?? 0, early_out_days: totals.early_out_days ?? 0,
        short_days: totals.short_days ?? 0, approved_overtime_minutes: totals.approved_overtime_minutes ?? 0,
        full_days: totals.full_days ?? 0, half_days: totals.half_days ?? 0, absent_days: totals.absent_days ?? 0,
      },
      trend,
      pending: { attendance_requests: attendanceRequests, overtime_requests: overtimeRequests, to_validate: view === 'team' && accessService.can(access, PERMISSION_KEYS.attendance.validate) ? totals.to_validate ?? 0 : 0 },
    };
  },
};
