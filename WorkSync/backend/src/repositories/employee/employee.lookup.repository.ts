import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { NamedItem } from '../../types/common.types.js';

const named = (table: string) => db<NamedItem>(table).select('id', 'name').orderBy('name');

/** Lookup lists used by employee forms and filters. */
export const lookupRepository = {
  /** Inserts a lookup row; returns { id, name } (and the parent column if any). */
  async create(table: string, row: Record<string, unknown>) {
    const [created] = await db(table).insert(row).returning(['id', 'name', ...Object.keys(row).filter((key) => key.endsWith('_id'))]);
    return created as NamedItem & Record<string, unknown>;
  },

  async existsIn(table: string, id: number) {
    return !!(await db(table).where({ id }).first('id'));
  },

  /**
   * The people a filter may offer, limited to the viewer's scope for one page's permission:
   *  - employees: the active employees the scope reaches;
   *  - managers: the active employees who are the reporting manager of at least one of those (so "Reporting Manager" lists real managers only).
   */
  async peopleInScope(ctx: ScopeCtx) {
    type Person = { id: number; department_id: number | null; name: string };
    /** What the employee picker shows and filters on, besides the work info ids. */
    type PickerInfo = { full_name: string; badge_id: string | null; photo_url: string | null; date_joining: string | null };
    type WorkInfoIds = { shift_id: number | null; company_id: number | null; job_position_id: number | null; job_role_id: number | null; work_type_id: number | null; employee_type_id: number | null };
    const person = (alias: string) => [`${alias}.id`, 'w.department_id', db.raw(`trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, '')) || coalesce(' (' || ${alias}.badge_id || ')', '') as name`)] as const;
    const inScope = () => applyEmployeeScope(db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true), 'e.id', ctx);
    const [employees, managers] = await Promise.all([
      // The employees also carry their work info, so a filter can offer only the shifts, companies, positions ... that these people really have.
      inScope().select(...person('e'), 'w.shift_id', 'w.company_id', 'w.job_position_id', 'w.job_role_id', 'w.work_type_id', 'w.employee_type_id',
        db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as full_name"), 'e.badge_id', 'e.photo_url', db.raw("to_char(w.date_joining, 'YYYY-MM-DD') as date_joining"))
        .orderBy('e.first_name').orderBy('e.id'),
      db('employees as m').leftJoin('employee_work_info as w', 'w.employee_id', 'm.id').where('m.is_active', true)
        .whereIn('m.id', inScope().whereNotNull('w.reporting_manager_id').select('w.reporting_manager_id'))
        .select(...person('m')).orderBy('m.first_name').orderBy('m.id'),
    ]);
    return { employees: employees as (Person & WorkInfoIds & PickerInfo)[], managers: managers as { id: number; department_id: number | null; name: string }[] };
  },

  async employeeLookups() {
    const [companies, departments, workTypes, employeeTypes, shifts, tags, jobPositions, jobRoles, managers] = await Promise.all([
      named('companies'), named('departments'), named('work_types'), named('employee_types'), named('shifts'), db('employee_tags').select('id', 'name', 'color').orderBy('name'),
      db('job_positions').select('id', 'name', 'department_id').orderBy('name'),
      db('job_roles').select('id', 'name', 'job_position_id').orderBy('name'),
      // Reporting Manager choices; the department lets the employee form offer only people of the chosen department.
      db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where({ 'e.is_active': true })
        .select('e.id', 'w.department_id', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) || coalesce(' (' || e.badge_id || ')', '') as name"))
        .orderBy('e.first_name'),
    ]);
    return { companies, departments, workTypes, employeeTypes, shifts, tags, jobPositions, jobRoles, managers };
  },
};
