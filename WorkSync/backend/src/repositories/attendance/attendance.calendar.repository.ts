import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import { applyView, CREDIT_SQL } from './attendance.day.repository.js';

const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;

interface CalendarFilters { employee_id?: number; department_id?: number }

/** Only Confirmed days, only the people the viewer's scope reaches (own, or the team without the viewer). */
function confirmedDays(view: 'own' | 'team', ctx: ScopeCtx, filters: CalendarFilters) {
  const query = applyView(db('attendances as t').join('employees as e', 'e.id', 't.employee_id').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
    .where('t.is_validated', true), view, ctx);
  if (filters.employee_id) query.where('e.id', filters.employee_id);
  if (filters.department_id) query.where('w.department_id', filters.department_id);
  return query;
}

/** Attendance → Calendar: the Confirmed days of a month, and who they belong to on one day. */
export const attendanceCalendarRepository = {
  async month(from: string, to: string, view: 'own' | 'team', ctx: ScopeCtx, filters: CalendarFilters) {
    return confirmedDays(view, ctx, filters).whereBetween('t.attendance_date', [from, to]).groupBy('t.attendance_date').orderBy('t.attendance_date')
      .select(db.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as date"), db.raw('count(*)::int as confirmed'), db.raw('coalesce(sum(t.worked_minutes), 0)::int as worked_minutes'),
        db.raw('min(t.first_in) as first_in'), db.raw('max(t.last_out) as last_out'), db.raw('coalesce(sum(t.approved_overtime_minutes), 0)::int as approved_overtime_minutes'),
        db.raw(`coalesce(sum(case ${CREDIT_SQL} when 'full' then 1 when 'half' then 0.5 else 0 end), 0)::float as credit_days`), db.raw(`min(${CREDIT_SQL}) as day_credit`)) as Promise<
      { date: string; confirmed: number; worked_minutes: number; first_in: Date | null; last_out: Date | null; approved_overtime_minutes: number; credit_days: number; day_credit: 'full' | 'half' | 'absent' | null }[]>;
  },

  async day(date: string, view: 'own' | 'team', ctx: ScopeCtx, filters: CalendarFilters) {
    return confirmedDays(view, ctx, filters).leftJoin('shifts as s', 's.id', 't.shift_id').where('t.attendance_date', date).orderBy('e.first_name').orderBy('e.id').limit(500)
      .select('e.id as employee_id', db.raw(`${NAME('e')} as employee_name`), 'e.badge_id', 'e.photo_url', 's.name as shift_name', 't.first_in', 't.last_out',
        't.worked_minutes', 't.break_minutes', 't.late_minutes', 't.early_out_minutes', 't.short_minutes', 't.approved_overtime_minutes', db.raw(`${CREDIT_SQL} as day_credit`)) as Promise<
      { employee_id: number; employee_name: string; badge_id: string; photo_url: string | null; shift_name: string | null; first_in: Date | null; last_out: Date | null;
        worked_minutes: number; break_minutes: number; late_minutes: number; early_out_minutes: number; short_minutes: number; approved_overtime_minutes: number; day_credit: 'full' | 'half' | 'absent' | null }[]>;
  },
};
