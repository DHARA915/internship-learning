import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyOwnOrTeam } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { AttendanceQuery } from '../../validators/attendance/attendance.day.validator.js';

type Executor = Knex | Knex.Transaction;
const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const WORK_INFO_FILTERS = ['company_id', 'department_id', 'job_position_id', 'work_type_id', 'reporting_manager_id'] as const;
/** The time-correction or confirmation request waiting for the day (the Attendances lists show it and hide "Confirm" while it waits). */
const OPEN_REQUEST = (field: 'id' | 'kind') => db.raw(`(select r.${field} from attendance_requests r where r.employee_id = t.employee_id and r.attendance_date = t.attendance_date
  and r.status = 'requested' and r.kind in ('attendance', 'confirmation') order by r.id desc limit 1) as open_request_${field}`);
/** The overtime request waiting for the day (the approver opens it from the row). */
const OPEN_OVERTIME = db.raw(`(select r.id from attendance_requests r where r.employee_id = t.employee_id and r.attendance_date = t.attendance_date
  and r.status = 'requested' and r.kind = 'overtime' order by r.id desc limit 1) as open_overtime_id`);
/** The day's latest overtime request (any status): the employee may still change or withdraw it until it is approved. */
const LATEST_OVERTIME = (field: 'id' | 'status') => db.raw(`(select r.${field} from attendance_requests r where r.employee_id = t.employee_id and r.attendance_date = t.attendance_date
  and r.kind = 'overtime' order by r.id desc limit 1) as latest_overtime_${field}`);
const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);

export interface DayRow {
  id: number; employee_id: number; employee_name: string; badge_id: string; photo_url: string | null; attendance_date: string;
  shift_id: number | null; shift_name: string | null; shift_start: Date | null; shift_end: Date | null; first_in: Date | null; last_out: Date | null;
  worked_minutes: number; break_minutes: number; late_minutes: number; early_out_minutes: number; short_minutes: number; overtime_minutes: number;
  approved_overtime_minutes: number; ot_status: string; clock_status: string; is_validated: boolean; source: string; notes: string | null; minimum_minutes: number; grace_minutes: number;
  open_request_id: number | null; open_request_kind: 'attendance' | 'confirmation' | null; open_overtime_id: number | null; latest_overtime_id: number | null; latest_overtime_status: string | null;
}

/** Narrows a query on `employees as e` to my own days (`own`) or my team's, without my own (`team`); `ctx` carries the permission's scope. */
/** A closed day's credit in SQL, the same rule as `dayCredit` in the engine. */
export const CREDIT_SQL = "(case when t.minimum_minutes <= 0 then null when t.worked_minutes >= t.minimum_minutes - greatest(t.grace_minutes, 10) then 'full' when t.worked_minutes * 2 >= t.minimum_minutes then 'half' else 'absent' end)";

export function applyView(query: Knex.QueryBuilder, view: 'own' | 'team', ctx: ScopeCtx): Knex.QueryBuilder {
  return applyOwnOrTeam(query, view, ctx);
}

/** Attendance → Attendances / My Attendances / Dashboard: the day rows. */
export const attendanceDayRepository = {
  /** Whether the employee exists and is active (HR adds days only for active employees). */
  async employeeState(employeeId: number, trx: Knex.Transaction): Promise<{ id: number; is_active: boolean } | undefined> {
    return trx('employees').where({ id: employeeId }).first('id', 'is_active');
  },

  /** The plain connection, for a service that passes "no transaction" to code that also runs inside one. */
  connection: db,

  transaction<T>(work: (trx: Knex.Transaction) => Promise<T>): Promise<T> {
    return db.transaction(work);
  },

  async list(filters: AttendanceQuery, ctx: ScopeCtx): Promise<{ rows: DayRow[]; total: number }> {
    const query = applyView(db('attendances as t').join('employees as e', 'e.id', 't.employee_id')
      .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('shifts as s', 's.id', 't.shift_id'), filters.view, ctx);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      query.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.employee_id) query.where('e.id', filters.employee_id);
    for (const filterKey of WORK_INFO_FILTERS) if (filters[filterKey]) query.where(`w.${filterKey}`, filters[filterKey]!);
    if (filters.shift_id) query.where('t.shift_id', filters.shift_id);
    if (filters.date_from) query.where('t.attendance_date', '>=', filters.date_from);
    if (filters.date_to) query.where('t.attendance_date', '<=', filters.date_to);
    if (filters.is_validated) query.where('t.is_validated', filters.is_validated === 'true');
    if (filters.ot_status) query.where('t.ot_status', filters.ot_status);
    if (filters.waiting === 'true') query.whereExists(db('attendance_requests as r').select(db.raw('1')).whereRaw('r.employee_id = t.employee_id and r.attendance_date = t.attendance_date').where('r.status', 'requested'));
    if (filters.day_credit) query.whereNot('t.clock_status', 'working').whereRaw(`${CREDIT_SQL} = ?`, [filters.day_credit]);
    if (filters.flag === 'late') query.where('t.late_minutes', '>', 0);
    if (filters.flag === 'early_out') query.where('t.early_out_minutes', '>', 0);
    if (filters.flag === 'short') query.where('t.short_minutes', '>', 0);
    if (filters.flag === 'overtime') query.where('t.overtime_minutes', '>', 0);
    if (filters.flag === 'running') query.where('t.clock_status', 'working');
    if (filters.flag === 'auto_closed') query.where('t.clock_status', 'auto_closed');
    const [counted] = await query.clone().count<{ count: string }[]>('t.id as count');
    const rows = await query.orderBy('t.attendance_date', 'desc').orderBy('e.first_name').orderBy('t.id', 'desc')
      .limit(filters.per_page).offset((filters.page - 1) * filters.per_page)
      .select('t.id', 't.employee_id', db.raw(`${NAME('e')} as employee_name`), 'e.badge_id', 'e.photo_url', DATE('t.attendance_date', 'attendance_date'),
        't.shift_id', 's.name as shift_name', 't.shift_start', 't.shift_end', 't.first_in', 't.last_out', 't.worked_minutes', 't.break_minutes', 't.late_minutes', 't.early_out_minutes',
        't.short_minutes', 't.overtime_minutes', 't.approved_overtime_minutes', 't.ot_status', 't.clock_status', 't.is_validated', 't.source', 't.notes', 't.minimum_minutes', 't.grace_minutes',
        OPEN_REQUEST('id'), OPEN_REQUEST('kind'), OPEN_OVERTIME, LATEST_OVERTIME('id'), LATEST_OVERTIME('status'));
    return { rows: rows as DayRow[], total: Number(counted?.count ?? 0) };
  },

  async byId(id: number, executor: Executor = db): Promise<DayRow | undefined> {
    return executor('attendances as t').join('employees as e', 'e.id', 't.employee_id').leftJoin('shifts as s', 's.id', 't.shift_id').where('t.id', id)
      .first('t.id', 't.employee_id', db.raw(`${NAME('e')} as employee_name`), 'e.badge_id', 'e.photo_url', DATE('t.attendance_date', 'attendance_date'),
        't.shift_id', 's.name as shift_name', 't.shift_start', 't.shift_end', 't.first_in', 't.last_out', 't.worked_minutes', 't.break_minutes', 't.late_minutes', 't.early_out_minutes',
        't.short_minutes', 't.overtime_minutes', 't.approved_overtime_minutes', 't.ot_status', 't.clock_status', 't.is_validated', 't.source', 't.notes', 't.minimum_minutes', 't.grace_minutes',
        OPEN_REQUEST('id'), OPEN_REQUEST('kind'), OPEN_OVERTIME, LATEST_OVERTIME('id'), LATEST_OVERTIME('status'));
  },

  sessions(attendanceId: number, executor: Executor = db) {
    return executor('attendance_activities').where({ attendance_id: attendanceId }).orderBy('check_in_at')
      .select('id', 'check_in_at', 'check_out_at', 'source') as Promise<{ id: number; check_in_at: Date; check_out_at: Date | null; source: string }[]>;
  },

  async sessionById(sessionId: number, executor: Executor = db) {
    return executor('attendance_activities').where({ id: sessionId }).first('id', 'attendance_id', 'employee_id', 'check_in_at', 'check_out_at', 'source');
  },

  /** Another session of the same employee that overlaps [from, to] (a running one counts as open-ended). */
  async overlapping(employeeId: number, from: Date, to: Date, excludeSessionId: number | null, executor: Executor = db) {
    const query = executor('attendance_activities').where({ employee_id: employeeId }).where('check_in_at', '<', to)
      .where((condition) => condition.whereNull('check_out_at').orWhere('check_out_at', '>', from));
    if (excludeSessionId) query.whereNot('id', excludeSessionId);
    return query.first('id', 'check_in_at', 'check_out_at');
  },

  async insertSession(row: { attendance_id: number; employee_id: number; check_in_at: Date; check_out_at: Date; source: string }, executor: Executor) {
    const [created] = await executor('attendance_activities').insert(row).returning('id');
    return (created as { id: number }).id;
  },

  async updateSession(id: number, patch: { check_in_at: Date; check_out_at: Date; source: string }, executor: Executor) {
    await executor('attendance_activities').where({ id }).update({ ...patch, updated_at: db.fn.now() });
  },

  async patchDay(id: number, patch: Record<string, unknown>, executor: Executor = db) {
    await executor('attendances').where({ id }).update({ ...patch, updated_at: db.fn.now() });
  },

  async setValidated(ids: number[], validated: boolean, userId: number, executor: Executor = db) {
    await executor('attendances').whereIn('id', ids).update({
      is_validated: validated, validated_by: validated ? userId : null, validated_at: validated ? db.fn.now() : null, updated_at: db.fn.now(),
    });
  },

  /**
   * Sweep: confirms every closed day on or before `cutoff` (the date, inclusive) that is still pending and has nothing to review: nobody changed it by hand (it is the
   * employee's own clock), it ended normally, was not late / early / short, and has no request waiting. Returns how many.
   */
  async autoConfirmClean(cutoff: string): Promise<number> {
    const updated = await db('attendances as t').where('t.is_validated', false).where('t.clock_status', 'closed').where('t.source', 'clock')
      .where('t.attendance_date', '<=', cutoff).where({ 't.late_minutes': 0, 't.early_out_minutes': 0, 't.short_minutes': 0 })
      .whereNotExists(db('attendance_requests as r').whereRaw('r.employee_id = t.employee_id and r.attendance_date = t.attendance_date').where('r.status', 'requested'))
      .update({ is_validated: true, validated_by: null, validated_at: db.fn.now(), updated_at: db.fn.now() });
    return updated;
  },

  /** Deletes a day with everything that belongs to it: its check-ins / check-outs go with it, and so do the requests made for that day (none is left pointing at a day that is gone). */
  async remove(id: number) {
    await db.transaction(async (trx) => {
      const day = await trx('attendances').where({ id }).first('employee_id', 'attendance_date');
      if (!day) return;
      await trx('attendance_requests').where({ employee_id: day.employee_id, attendance_date: day.attendance_date }).del();
      await trx('attendances').where({ id }).del();
    });
  },

  /**
   * Approved overtime per employee between two dates (both included), counting only Confirmed days: the figure other modules (payroll ...)
   * should use. The day's `approved_overtime_minutes` is the source of truth; it never exceeds the overtime the day really has.
   */
  async approvedOvertime(from: string, to: string, employeeIds?: number[]): Promise<{ employee_id: number; minutes: number }[]> {
    const query = db('attendances').whereBetween('attendance_date', [from, to]).where({ is_validated: true, ot_status: 'approved' })
      .groupBy('employee_id').select('employee_id', db.raw('sum(approved_overtime_minutes)::int as minutes'));
    if (employeeIds?.length) query.whereIn('employee_id', employeeIds);
    return query as Promise<{ employee_id: number; minutes: number }[]>;
  },

  /** Employees (active, in scope) for the dashboard, and who checked in today, was late, or is running now. */
  async todayStats(date: string, view: 'own' | 'team', ctx: ScopeCtx) {
    const people = applyView(db('employees as e').where('e.is_active', true), view, ctx);
    const [headcounted] = await people.clone().count<{ count: string }[]>('e.id as count');
    const days = applyView(db('attendances as t').join('employees as e', 'e.id', 't.employee_id').where('t.attendance_date', date), view, ctx);
    const [stats] = await days.clone().select(
      db.raw('count(*)::int as present'), db.raw('count(*) filter (where t.late_minutes > 0)::int as late'),
      db.raw("count(*) filter (where t.clock_status = 'working')::int as running")) as { present: number; late: number; running: number }[];
    const lateToday = await days.clone().where('t.late_minutes', '>', 0).orderBy('t.late_minutes', 'desc').limit(5)
      .select(db.raw(`${NAME('e')} as name`), 'e.badge_id', 't.late_minutes');
    return { headcount: Number(headcounted?.count ?? 0), ...stats!, lateToday: lateToday as { name: string; badge_id: string; late_minutes: number }[] };
  },

  /** How many of these employees have a day row on `date` (they checked in, or HR entered it). */
  async countWithDay(date: string, employeeIds: number[]): Promise<number> {
    if (!employeeIds.length) return 0;
    const [row] = await db('attendances').where('attendance_date', date).whereIn('employee_id', employeeIds).count<{ count: string }[]>('id as count');
    return Number(row?.count ?? 0);
  },

  async rangeStats(from: string, to: string, view: 'own' | 'team', ctx: ScopeCtx) {
    const days = applyView(db('attendances as t').join('employees as e', 'e.id', 't.employee_id').whereBetween('t.attendance_date', [from, to]), view, ctx);
    return days.select(DATE('t.attendance_date', 'date'), db.raw('count(*)::int as present'), db.raw('count(*) filter (where t.late_minutes > 0)::int as late'),
      db.raw('coalesce(sum(t.worked_minutes), 0)::int as worked_minutes')).groupBy('t.attendance_date').orderBy('t.attendance_date') as Promise<
      { date: string; present: number; late: number; worked_minutes: number }[]>;
  },

  async monthTotals(from: string, to: string, view: 'own' | 'team', ctx: ScopeCtx) {
    const days = applyView(db('attendances as t').join('employees as e', 'e.id', 't.employee_id').whereBetween('t.attendance_date', [from, to]), view, ctx);
    const [totals] = await days.select(
      db.raw('count(*)::int as days'), db.raw('coalesce(sum(t.worked_minutes), 0)::int as worked_minutes'),
      db.raw('count(*) filter (where t.late_minutes > 0)::int as late_days'), db.raw('count(*) filter (where t.early_out_minutes > 0)::int as early_out_days'),
      db.raw('count(*) filter (where t.short_minutes > 0)::int as short_days'), db.raw('coalesce(sum(t.approved_overtime_minutes), 0)::int as approved_overtime_minutes'),
      db.raw('count(*) filter (where not t.is_validated and t.clock_status <> \'working\')::int as to_validate'),
      ...(['full', 'half', 'absent'] as const).map((credit) => db.raw(`count(*) filter (where t.is_validated and ${CREDIT_SQL} = '${credit}')::int as ${credit}_days`))) as Record<string, number>[];
    return totals!;
  },
};
