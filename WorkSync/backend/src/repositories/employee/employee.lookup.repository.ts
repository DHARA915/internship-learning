import { db } from '../../config/database.js';
import type { NamedItem } from '../../types/common.types.js';

const named = (table: string) => db<NamedItem>(table).select('id', 'name').orderBy('name');

/** Lookup lists used by employee forms and filters. */
export const lookupRepository = {
  /** Inserts a lookup row; returns { id, name } (and the parent column if any). */
  async create(table: string, row: Record<string, unknown>) {
    const [created] = await db(table).insert(row).returning(['id', 'name', ...Object.keys(row).filter((k) => k.endsWith('_id'))]);
    return created as NamedItem & Record<string, unknown>;
  },

  async existsIn(table: string, id: number) {
    return !!(await db(table).where({ id }).first('id'));
  },

  async employeeLookups() {
    const [companies, departments, workTypes, employeeTypes, shifts, tags, jobPositions, jobRoles, managers] = await Promise.all([
      named('companies'), named('departments'), named('work_types'), named('employee_types'), named('shifts'), db('employee_tags').select('id', 'name', 'color').orderBy('name'),
      db('job_positions').select('id', 'name', 'department_id').orderBy('name'),
      db('job_roles').select('id', 'name', 'job_position_id').orderBy('name'),
      db('employees').where({ is_active: true })
        .select('id', db.raw("trim(first_name || ' ' || coalesce(last_name, '')) || coalesce(' (' || badge_id || ')', '') as name"))
        .orderBy('first_name'),
    ]);
    return { companies, departments, workTypes, employeeTypes, shifts, tags, jobPositions, jobRoles, managers };
  },
};
