import { db } from '../../config/database.js';
import { applyOwnOrTeam } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Breakdown, HolidayDates, WeeklyOffRule } from '../../utils/leaveCalendar.js';

/** Whose leave: these employees, or the people a view reaches (mine, or my team's without me) with optional calendar filters. */
export type LeaveWho = { employeeIds: number[] } | { view: 'own' | 'team'; ctx: ScopeCtx; employeeId?: number; departmentId?: number };

export type LeaveStatus = 'approved' | 'requested';
export interface ApprovedLeaveRow {
  status: LeaveStatus;
  employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null; company_id: number | null; leave_type: string; payment: 'paid' | 'unpaid'; exclude_company_leaves: boolean; exclude_holidays: boolean;
  start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown;
}
export interface CompanyWeeklyOff extends WeeklyOffRule { company_id: number | null }
export interface CompanyHoliday extends HolidayDates { name: string; company_id: number | null }

const NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);

/** What Attendance needs to know about leave: approved leave touching a date range, and the weekly offs and holidays that decide which of its dates count. */
export const leaveAttendanceRepository = {
  /** Leave touching a date range. Attendance asks for approved leave only; the Leave Calendar also asks for requests still waiting. */
  async approvedLeave(from: string, to: string, who: LeaveWho, statuses: LeaveStatus[] = ['approved']): Promise<ApprovedLeaveRow[]> {
    const query = db('leave_requests as r').join('employees as e', 'e.id', 'r.employee_id').join('leave_types as t', 't.id', 'r.leave_type_id')
      .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').whereIn('r.status', statuses).andWhere('e.is_active', true)
      .andWhere('r.start_date', '<=', to).andWhere('r.end_date', '>=', from);
    if ('employeeIds' in who) {
      if (!who.employeeIds.length) return [];
      query.whereIn('r.employee_id', who.employeeIds);
    } else {
      applyOwnOrTeam(query, who.view, who.ctx);
      if (who.employeeId) query.where('e.id', who.employeeId);
      if (who.departmentId) query.where('w.department_id', who.departmentId);
    }
    return query.select('r.status', 'r.employee_id', db.raw(`${NAME} as employee_name`), 'e.badge_id', 'e.photo_url', 'w.company_id', 't.name as leave_type', 't.payment', 't.exclude_company_leaves', 't.exclude_holidays', DATE('r.start_date', 'start_date'), DATE('r.end_date', 'end_date'),
      'r.start_breakdown', 'r.end_breakdown') as Promise<ApprovedLeaveRow[]>;
  },

  /** The company an employee works for (the weekly offs and holidays that apply to them). */
  async companyOf(employeeId: number): Promise<number | null> {
    const row = await db('employee_work_info').where({ employee_id: employeeId }).first('company_id');
    return (row?.company_id as number | null | undefined) ?? null;
  },

  async weeklyOffs(): Promise<CompanyWeeklyOff[]> {
    return db('company_leaves').select('weekday', 'week_of_month', 'company_id') as Promise<CompanyWeeklyOff[]>;
  },

  /** Holidays for everyone. A holiday for chosen departments, positions or people is not counted here (it would need each person's work info). */
  async holidaysForAll(): Promise<CompanyHoliday[]> {
    return db('holidays').where('is_for_all', true).select('name', DATE('start_date', 'start_date'), DATE('end_date', 'end_date'), 'is_recurring', 'company_id') as Promise<CompanyHoliday[]>;
  },
};
