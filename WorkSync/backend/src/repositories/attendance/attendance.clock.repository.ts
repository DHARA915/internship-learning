import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { ActivityQuery } from '../../validators/attendance/attendance.activity.validator.js';
import type { ActivityPair } from '../../utils/attendanceEngine.js';

type Executor = Knex | Knex.Transaction;
const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const FILTERS = ['company_id', 'department_id', 'job_position_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;

export interface DayShift {
  shift_id: number;
  shift_name: string;
  /** Hours of that shift on that weekday; null = the shift has schedules but none for this weekday (a day off). */
  day: { start_time: string; end_time: string; minimum_working_minutes: number; is_night_shift: boolean; auto_checkout: boolean; auto_checkout_time: string | null } | null;
  /** The shift has no weekly schedule at all (so there are no times to judge). */
  has_schedule: boolean;
  grace_minutes: number;
}

export interface AttendanceRow {
  id: number;
  employee_id: number;
  attendance_date: string;
  shift_id: number | null;
  shift_start: Date | null;
  shift_end: Date | null;
  minimum_minutes: number;
  grace_minutes: number;
  first_in: Date | null;
  last_out: Date | null;
  worked_minutes: number;
  break_minutes: number;
  ot_status: string;
  clock_status: string;
  /** clock = only the employee's own punches; request / manual = changed by hand. */
  source: string;
  is_validated: boolean;
  /** The person who confirmed the day; empty while Pending or when the day confirmed itself at check-out. */
  validated_by: number | null;
}

export interface OpenActivity { id: number; attendance_id: number; employee_id: number; check_in_at: Date; attendance_date: string }

export interface SummaryPatch {
  first_in: Date | null; last_out: Date | null; worked_minutes: number; break_minutes: number; late_minutes: number; early_out_minutes: number;
  short_minutes: number; overtime_minutes: number; ot_status: string; clock_status: string;
  /** Set when the day closes clean (confirmed by itself) or reopens / is not clean (back to pending). */
  is_validated: boolean; validated_by: number | null; validated_at: Date | null;
}

/** Attendance → Check-in / Check-out: the day row, its check-in / check-out pairs, and the log list. */
export const attendanceClockRepository = {
  /** Runs `work` in one transaction (all or nothing). */
  transaction<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return db.transaction(work);
  },

  async employee(employeeId: number, executor: Executor = db) {
    return executor('employees').where({ id: employeeId }).first('id', 'is_active');
  },

  async regularShiftId(employeeId: number, executor: Executor = db): Promise<number | null> {
    const row = await executor('employee_work_info').where({ employee_id: employeeId }).first('shift_id');
    return (row?.shift_id as number | null | undefined) ?? null;
  },

  /** The shift's hours on a weekday, and its grace minutes. */
  async dayShift(shiftId: number, weekday: string, executor: Executor = db): Promise<DayShift | null> {
    const shift = await executor('shifts').where({ id: shiftId }).first('id', 'name', 'grace_minutes');
    if (!shift) return null;
    const schedules = await executor('shift_schedules').where({ shift_id: shiftId })
      .select('day', db.raw("to_char(start_time, 'HH24:MI') as start_time"), db.raw("to_char(end_time, 'HH24:MI') as end_time"),
        'minimum_working_minutes', 'is_night_shift', 'auto_checkout', db.raw("to_char(auto_checkout_time, 'HH24:MI') as auto_checkout_time"));
    const day = schedules.find((schedule: { day: string }) => schedule.day === weekday) ?? null;
    return {
      shift_id: shift.id, shift_name: shift.name, has_schedule: schedules.length > 0, grace_minutes: shift.grace_minutes ?? 0,
      day: day && {
        start_time: day.start_time, end_time: day.end_time, minimum_working_minutes: day.minimum_working_minutes, is_night_shift: day.is_night_shift,
        auto_checkout: day.auto_checkout, auto_checkout_time: day.auto_checkout_time,
      },
    };
  },

  /** The employee's running session, if any. `lock` (inside a transaction) makes a second request wait, so two presses can never both act on it. */
  async openActivity(employeeId: number, executor: Executor = db, lock = false): Promise<OpenActivity | undefined> {
    const query = executor('attendance_activities as a').join('attendances as t', 't.id', 'a.attendance_id')
      .where('a.employee_id', employeeId).whereNull('a.check_out_at');
    if (lock) query.forUpdate();
    return query.first('a.id', 'a.attendance_id', 'a.employee_id', 'a.check_in_at', db.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as attendance_date"));
  },

  async attendanceOn(employeeId: number, date: string, executor: Executor = db): Promise<AttendanceRow | undefined> {
    return executor('attendances').where({ employee_id: employeeId, attendance_date: date }).first(ATTENDANCE_COLUMNS(executor));
  },

  async attendanceById(id: number, executor: Executor = db): Promise<AttendanceRow | undefined> {
    return executor('attendances').where({ id }).first(ATTENDANCE_COLUMNS(executor));
  },

  /** The day row for an employee and date: created with the shift snapshot if it does not exist yet. */
  async ensureAttendance(row: {
    employee_id: number; attendance_date: string; shift_id: number | null; shift_start: Date | null; shift_end: Date | null; minimum_minutes: number; grace_minutes: number;
  }, executor: Executor): Promise<number> {
    const [created] = await executor('attendances').insert({ ...row, source: 'clock', clock_status: 'working' })
      .onConflict(['employee_id', 'attendance_date']).merge({ updated_at: db.fn.now() }).returning('id');
    return (created as { id: number }).id;
  },

  async insertActivity(row: { attendance_id: number; employee_id: number; check_in_at: Date; source: string }, executor: Executor) {
    await executor('attendance_activities').insert(row);
  },

  async closeActivity(id: number, checkOutAt: Date, source: string, executor: Executor) {
    await executor('attendance_activities').where({ id }).update({ check_out_at: checkOutAt, source, updated_at: db.fn.now() });
  },

  async pairs(attendanceId: number, executor: Executor = db): Promise<ActivityPair[]> {
    const rows = await executor('attendance_activities').where({ attendance_id: attendanceId }).orderBy('check_in_at').select('check_in_at', 'check_out_at');
    return rows.map((row: { check_in_at: Date; check_out_at: Date | null }) => ({ checkIn: row.check_in_at, checkOut: row.check_out_at }));
  },

  /** A request for that day is waiting for a decision (so a person still has to look at the day). */
  async hasWaitingRequest(employeeId: number, date: string, executor: Executor = db): Promise<boolean> {
    return !!(await executor('attendance_requests').where({ employee_id: employeeId, attendance_date: date, status: 'requested' }).first('id'));
  },

  async saveSummary(attendanceId: number, patch: SummaryPatch, executor: Executor) {
    await executor('attendances').where({ id: attendanceId }).update({ ...patch, updated_at: db.fn.now() });
  },

  /** The latest day closed by the job for this employee on or after `since`. */
  async latestAutoClosed(employeeId: number, since: string) {
    return db('attendances as t').where('t.employee_id', employeeId).where('t.clock_status', 'auto_closed').where('t.attendance_date', '>=', since)
      .orderBy('t.attendance_date', 'desc')
      .first(db.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as attendance_date"), 't.last_out');
  },

  /** Sessions still open whose attendance day started before `before` (candidates for the hourly job), with what is needed to find their closing time. */
  async openSessions(): Promise<{
    id: number; attendance_id: number; employee_id: number; check_in_at: Date; attendance_date: string; shift_id: number | null; shift_end: Date | null;
  }[]> {
    return db('attendance_activities as a').join('attendances as t', 't.id', 'a.attendance_id').whereNull('a.check_out_at')
      .select('a.id', 'a.attendance_id', 'a.employee_id', 'a.check_in_at', db.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as attendance_date"), 't.shift_id', 't.shift_end');
  },

  /** The Check-in / Check-out Log: one row per session, limited to the employees the viewer's scope reaches. */
  async activities(filters: ActivityQuery, ctx: ScopeCtx) {
    const query = applyEmployeeScope(db('attendance_activities as a').join('attendances as t', 't.id', 'a.attendance_id')
      .join('employees as e', 'e.id', 'a.employee_id').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id'), 'e.id', ctx);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      query.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.view === 'own') query.where('e.id', ctx.employeeId ?? 0);
    else if (filters.view === 'team' && ctx.employeeId) query.whereNot('e.id', ctx.employeeId);
    if (filters.employee_id) query.where('e.id', filters.employee_id);
    for (const filterKey of FILTERS) {
      if (!filters[filterKey]) continue;
      // The day's own shift (what was worked) rather than the employee's current one.
      query.where(filterKey === 'shift_id' ? 't.shift_id' : `w.${filterKey}`, filters[filterKey]!);
    }
    if (filters.date_from) query.where('t.attendance_date', '>=', filters.date_from);
    if (filters.date_to) query.where('t.attendance_date', '<=', filters.date_to);
    const [counted] = await query.clone().count<{ count: string }[]>('a.id as count');
    const rows = await query.orderBy('t.attendance_date', 'desc').orderBy('a.check_in_at', 'desc').orderBy('a.id', 'desc')
      .limit(filters.per_page).offset((filters.page - 1) * filters.per_page)
      .select('a.id', 'a.attendance_id', 'a.check_in_at', 'a.check_out_at', 'a.source', db.raw("to_char(t.attendance_date, 'YYYY-MM-DD') as attendance_date"),
        'e.id as employee_id', db.raw(`${NAME('e')} as employee_name`), 'e.badge_id', 'e.photo_url');
    return { rows, total: Number(counted?.count ?? 0) };
  },
};

function ATTENDANCE_COLUMNS(executor: Executor) {
  return [
    'id', 'employee_id', executor.raw("to_char(attendance_date, 'YYYY-MM-DD') as attendance_date"), 'shift_id', 'shift_start', 'shift_end', 'minimum_minutes',
    'grace_minutes', 'first_in', 'last_out', 'worked_minutes', 'break_minutes', 'ot_status', 'clock_status', 'source', 'is_validated', 'validated_by',
  ];
}
