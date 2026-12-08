import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { RotationRule } from '../../utils/rotation.js';
import type { ShiftRosterQuery } from '../../validators/employee/employee.shiftRoster.validator.js';

const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const WORK_FILTERS = ['company_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;

export interface RosterEmployee {
  id: number; name: string; badge_id: string; photo_url: string | null; is_active: boolean;
  department: string | null; job_position: string | null; shift_id: number | null;
}
export interface RosterRequest { employee_id: number; reallocate_to: number | null; shift_id: number; previous_shift_id: number | null; requested_date: string; requested_till: string | null; is_permanent: boolean }
export interface RosterRotation extends RotationRule { employee_id: number; archived_on: string | null; steps: number[] }
export interface RosterOverride { employee_id: number; roster_date: string; shift_id: number | null }
export interface ShiftDays { shift_id: number; day: string; start_time: string; end_time: string }

/** Employee → Work Schedules → Shift Roster: who works which shift on which day. */
export const shiftRosterRepository = {
  async employees(filters: ShiftRosterQuery, ctx: ScopeCtx): Promise<{ rows: RosterEmployee[]; total: number }> {
    const queryBuilder = applyEmployeeScope(db('employees as e')
      .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('departments as d', 'd.id', 'w.department_id')
      .leftJoin('job_positions as j', 'j.id', 'w.job_position_id'), 'e.id', ctx).where('e.is_active', true);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      queryBuilder.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (filters.employee_id) queryBuilder.where('e.id', filters.employee_id);
    if (filters.ids) queryBuilder.whereIn('e.id', filters.ids.split(',').map(Number));
    for (const filterKey of WORK_FILTERS) if (filters[filterKey]) queryBuilder.where(`w.${filterKey}`, filters[filterKey]!);
    const [counted] = await queryBuilder.clone().count<{ count: string }[]>('e.id as count');
    // The viewer's own row first (a manager or HR sees themselves at the top), then everyone by name.
    const rows = await queryBuilder.orderByRaw('(e.id = ?) desc', [ctx.employeeId ?? 0]).orderByRaw(NAME('e')).orderBy('e.id').limit(filters.per_page).offset((filters.page - 1) * filters.per_page)
      .select('e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url', 'e.is_active', 'd.name as department', 'j.name as job_position', 'w.shift_id');
    return { rows, total: Number(counted?.count ?? 0) };
  },

  /** Approved requests that touch [from, to] (the employee's own, or swaps they are the partner of). */
  async requests(employeeIds: number[], from: string, toDate: string): Promise<RosterRequest[]> {
    if (!employeeIds.length) return [];
    return db('shift_requests as r').where('r.status', 'approved')
      .where((condition) => condition.whereIn('r.employee_id', employeeIds).orWhereIn('r.reallocate_to', employeeIds))
      .where('r.requested_date', '<=', toDate).where((condition) => condition.where('r.is_permanent', true).orWhere('r.requested_till', '>=', from))
      .select('r.employee_id', 'r.reallocate_to', 'r.shift_id', 'r.previous_shift_id', db.raw("to_char(r.requested_date, 'YYYY-MM-DD') as requested_date"),
        db.raw("to_char(r.requested_till, 'YYYY-MM-DD') as requested_till"), 'r.is_permanent');
  },

  async rotations(employeeIds: number[], from: string): Promise<RosterRotation[]> {
    if (!employeeIds.length) return [];
    return db('rotating_shift_assigns as a').whereIn('a.employee_id', employeeIds).where((condition) => condition.where('a.is_active', true).orWhere('a.archived_on', '>', from))
      .select('a.employee_id', db.raw("to_char(a.start_date, 'YYYY-MM-DD') as start_date"), 'a.based_on', 'a.rotate_after_days', 'a.rotate_every',
        db.raw("to_char(a.archived_on, 'YYYY-MM-DD') as archived_on"),
        db.raw('coalesce((select array_agg(st.shift_id order by st.position) from rotating_shift_steps st where st.rotating_shift_id = a.rotation_id), \'{}\') as steps'));
  },

  async overrides(employeeIds: number[], from: string, toDate: string): Promise<RosterOverride[]> {
    if (!employeeIds.length) return [];
    return db('shift_roster_entries').whereIn('employee_id', employeeIds).whereBetween('roster_date', [from, toDate])
      .select('employee_id', db.raw("to_char(roster_date, 'YYYY-MM-DD') as roster_date"), 'shift_id');
  },

  async shifts(): Promise<{ id: number; name: string }[]> {
    return db('shifts').orderBy('name').select('id', 'name');
  },

  /** Working days (and hours) of every shift; a shift without any is treated as working every day. */
  async schedules(): Promise<ShiftDays[]> {
    return db('shift_schedules').select('shift_id', 'day', db.raw("to_char(start_time, 'HH24:MI') as start_time"), db.raw("to_char(end_time, 'HH24:MI') as end_time"));
  },

  /** Ids among `ids` within the scope. */
  async inScope(ids: number[], ctx: ScopeCtx): Promise<Set<number>> {
    if (!ids.length) return new Set();
    if (ctx.scope === 'all') return new Set(ids);
    return new Set((await applyEmployeeScope(db('employees as e').whereIn('e.id', ids), 'e.id', ctx).pluck('e.id')) as number[]);
  },

  async employee(id: number) {
    return db('employees as e').where('e.id', id).first('e.id', db.raw(`${NAME('e')} as name`), 'e.is_active');
  },

  async shiftExists(id: number) {
    return !!(await db('shifts').where({ id }).first('id'));
  },

  async setEntries(employeeId: number, dates: string[], shiftId: number | null, userId: number | null) {
    await db('shift_roster_entries').insert(dates.map((date) => ({ employee_id: employeeId, roster_date: date, shift_id: shiftId, created_by: userId, updated_by: userId })))
      .onConflict(['employee_id', 'roster_date']).merge({ shift_id: shiftId, updated_by: userId, updated_at: db.fn.now() });
  },

  async clearEntries(employeeId: number, dates: string[]) {
    return db('shift_roster_entries').where({ employee_id: employeeId }).whereIn('roster_date', dates).del();
  },

  /** Form data: the employees the edit scope reaches, and the shifts. */
  async editable(ctx: ScopeCtx) {
    return applyEmployeeScope(db('employees as e').where('e.is_active', true), 'e.id', ctx).orderByRaw(NAME('e'))
      .select('e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url');
  },
};
