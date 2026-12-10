import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { RequestQuery } from '../../validators/attendance/attendance.request.validator.js';
import { applyView } from './attendance.day.repository.js';

type Executor = Knex | Knex.Transaction;
const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const WORK_INFO_FILTERS = ['company_id', 'department_id', 'job_position_id', 'work_type_id', 'reporting_manager_id'] as const;
const COLUMNS = [
  'r.id', 'r.employee_id', db.raw(`${NAME('e')} as employee_name`), 'e.badge_id', 'e.photo_url', db.raw("to_char(r.attendance_date, 'YYYY-MM-DD') as attendance_date"),
  'r.kind', 'r.activity_id', 'r.requested_in', 'r.requested_out', 'r.overtime_minutes', 'r.description', 'r.status', 'r.decided_by', 'r.decided_at', 'r.decision_reason',
  'r.created_at', 'u.username as decided_by_name', 't.shift_id', 's.name as shift_name', 't.worked_minutes', 't.minimum_minutes', 't.overtime_minutes as day_overtime_minutes',
  't.first_in as day_first_in', 't.last_out as day_last_out', 't.late_minutes as day_late_minutes', 't.early_out_minutes as day_early_out_minutes',
  't.short_minutes as day_short_minutes', 't.source as day_source', 't.clock_status as day_clock_status', 't.is_validated as day_validated',
];

export interface RequestRow {
  id: number; employee_id: number; employee_name: string; badge_id: string; photo_url: string | null; attendance_date: string;
  kind: 'attendance' | 'overtime' | 'confirmation'; activity_id: number | null; requested_in: Date | null; requested_out: Date | null; overtime_minutes: number;
  description: string; status: 'requested' | 'approved' | 'rejected' | 'cancelled'; decided_by: number | null; decided_at: Date | null; decision_reason: string | null;
  created_at: Date; decided_by_name: string | null; shift_id: number | null; shift_name: string | null; worked_minutes: number | null; minimum_minutes: number | null;
  day_overtime_minutes: number | null;
  /** The day this request is about, as it is now (null fields when the day does not exist yet). */
  day_first_in: Date | null; day_last_out: Date | null; day_late_minutes: number | null; day_early_out_minutes: number | null; day_short_minutes: number | null;
  day_source: string | null; day_clock_status: string | null; day_validated: boolean | null;
}

const base = (executor: Executor = db) => executor('attendance_requests as r').join('employees as e', 'e.id', 'r.employee_id')
  .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('users as u', 'u.id', 'r.decided_by')
  .leftJoin('attendances as t', (join) => join.on('t.employee_id', 'r.employee_id').andOn('t.attendance_date', 'r.attendance_date'))
  .leftJoin('shifts as s', 's.id', 't.shift_id');

/** Attendance → Attendance Requests (corrections and overtime). */
export const attendanceRequestRepository = {
  async list(filters: RequestQuery, ctx: ScopeCtx): Promise<{ rows: RequestRow[]; total: number; counts: { requested: number } }> {
    const query = applyView(base(), filters.view, ctx);
    if (filters.kind) query.whereIn('r.kind', filters.kind);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      query.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.employee_id) query.where('e.id', filters.employee_id);
    for (const filterKey of WORK_INFO_FILTERS) if (filters[filterKey]) query.where(`w.${filterKey}`, filters[filterKey]!);
    if (filters.shift_id) query.where('t.shift_id', filters.shift_id);
    if (filters.date_from) query.where('r.attendance_date', '>=', filters.date_from);
    if (filters.date_to) query.where('r.attendance_date', '<=', filters.date_to);
    const [open] = await query.clone().where('r.status', 'requested').count<{ count: string }[]>('r.id as count');
    if (filters.status) query.where('r.status', filters.status);
    const [counted] = await query.clone().count<{ count: string }[]>('r.id as count');
    const rows = await query.orderByRaw("case r.status when 'requested' then 0 else 1 end").orderBy('r.attendance_date', 'desc').orderBy('r.id', 'desc')
      .limit(filters.per_page).offset((filters.page - 1) * filters.per_page).select(COLUMNS);
    return { rows: rows as RequestRow[], total: Number(counted?.count ?? 0), counts: { requested: Number(open?.count ?? 0) } };
  },

  async byId(id: number, executor: Executor = db): Promise<RequestRow | undefined> {
    return base(executor).where('r.id', id).first(COLUMNS);
  },

  async byIds(ids: number[]): Promise<RequestRow[]> {
    return base().whereIn('r.id', ids).select(COLUMNS);
  },

  /** A time-correction or confirmation request is already waiting for that employee and day (`exceptId`: the request being edited). */
  async hasOpenDayRequest(employeeId: number, date: string, exceptId: number | null, executor: Executor = db): Promise<boolean> {
    const query = executor('attendance_requests').where({ employee_id: employeeId, attendance_date: date, status: 'requested' }).whereIn('kind', ['attendance', 'confirmation']);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async forDay(employeeId: number, date: string): Promise<RequestRow[]> {
    return base().where('r.employee_id', employeeId).where('r.attendance_date', date).orderBy('r.id', 'desc').select(COLUMNS);
  },

  async insert(row: Record<string, unknown>, executor: Executor = db): Promise<number> {
    const [created] = await executor('attendance_requests').insert(row).returning('id');
    return (created as { id: number }).id;
  },

  async update(id: number, patch: Record<string, unknown>, executor: Executor = db) {
    await executor('attendance_requests').where({ id }).update({ ...patch, updated_at: db.fn.now() });
  },

  /** Overtime requests of that day still waiting for a decision. */
  async openOvertimeCount(employeeId: number, date: string, executor: Executor = db): Promise<number> {
    const [row] = await executor('attendance_requests').where({ employee_id: employeeId, attendance_date: date, kind: 'overtime', status: 'requested' }).count({ total: '*' });
    return Number(row?.total ?? 0);
  },

  async shiftName(shiftId: number): Promise<string | undefined> {
    return (await db('shifts').where({ id: shiftId }).first('name'))?.name;
  },

  async remove(id: number, executor: Executor = db) {
    await executor('attendance_requests').where({ id }).del();
  },

  /** The employee's day row for a date (to check overtime against and to mark). */
  async dayOf(employeeId: number, date: string, executor: Executor = db) {
    return executor('attendances').where({ employee_id: employeeId, attendance_date: date })
      .first('id', 'overtime_minutes', 'approved_overtime_minutes', 'ot_status', 'clock_status', 'is_validated', 'source');
  },

  /** Waiting requests of one list: `attendance` also counts the confirmation requests (both are on the Attendance Requests tab). */
  async openCount(view: 'own' | 'team', ctx: ScopeCtx, kind: 'attendance' | 'overtime') {
    const query = applyView(db('attendance_requests as r').join('employees as e', 'e.id', 'r.employee_id').where('r.status', 'requested')
      .whereIn('r.kind', kind === 'attendance' ? ['attendance', 'confirmation'] : ['overtime']), view, ctx);
    const [counted] = await query.count<{ count: string }[]>('r.id as count');
    return Number(counted?.count ?? 0);
  },
};
