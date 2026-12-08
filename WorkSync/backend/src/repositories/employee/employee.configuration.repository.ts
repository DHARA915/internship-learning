import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { ConfigQuery, ConfigType } from '../../validators/employee/employee.configuration.validator.js';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);
const hhmm = (col: string) => db.raw(`to_char(${col}, 'HH24:MI')`);

interface Usage { table: string; column: string; one: string; many: string; distinct?: string }
/** A rotation's ordered steps live in their own table. */
export interface Steps { table: string; parent: string; ref: string; refTable: string }

interface Def {
  table: string;
  label: string;
  list: () => Knex.QueryBuilder;
  searchCols: string[];
  /** Column the list is sorted by (the name, or the shift for schedules). */
  sortCol: string;
  usage: Usage[];
  steps?: Steps;
}

/** Ordered steps of a rotation as [{ id, name }], aggregated per row. */
const stepsJson = (steps: Steps) => db.raw(`coalesce((
  select json_agg(json_build_object('id', r.id, 'name', r.name) order by st.position)
  from ${steps.table} st join ${steps.refTable} r on r.id = st.${steps.ref} where st.${steps.parent} = x.id), '[]') as steps`);

const SHIFT_STEPS: Steps = { table: 'rotating_shift_steps', parent: 'rotating_shift_id', ref: 'shift_id', refTable: 'shifts' };
const WORK_TYPE_STEPS: Steps = { table: 'rotating_work_type_steps', parent: 'rotating_work_type_id', ref: 'work_type_id', refTable: 'work_types' };
const employees = (table: string, column: string): Usage => ({ table, column, one: 'employee', many: 'employees' });

/** Table, list query and "where is it used" for each Configuration list. */
const DEFS: Record<ConfigType, Def> = {
  shifts: {
    table: 'shifts', label: 'Shift', sortCol: 'x.name', searchCols: ['x.name'],
    list: () => db('shifts as x').select('x.id', 'x.name', 'x.grace_minutes'),
    usage: [
      employees('employee_work_info', 'shift_id'),
      { table: 'employee_contracts', column: 'shift_id', one: 'contract', many: 'contracts' },
      { table: 'shift_schedules', column: 'shift_id', one: 'shift schedule', many: 'shift schedules' },
      { table: 'rotating_shift_steps', column: 'shift_id', one: 'rotating shift', many: 'rotating shifts' },
      { table: 'shift_requests', column: 'shift_id', one: 'shift request', many: 'shift requests' },
      { table: 'shift_roster_entries', column: 'shift_id', one: 'shift roster change', many: 'shift roster changes' },
    ],
  },
  'shift-schedules': {
    table: 'shift_schedules', label: 'Shift schedule', sortCol: 's.name', searchCols: ['s.name', 'x.day'],
    list: () => db('shift_schedules as x').join('shifts as s', 's.id', 'x.shift_id')
      .select('x.id', 'x.shift_id', 's.name as shift_name', 'x.day', 'x.is_night_shift', 'x.auto_checkout',
        { start_time: hhmm('x.start_time') }, { end_time: hhmm('x.end_time') }, { auto_checkout_time: hhmm('x.auto_checkout_time') },
        db.raw("to_char(make_interval(mins => x.minimum_working_minutes), 'HH24:MI') as minimum_working_hours"),
        // Name used in messages ("Morning Shift · Monday").
        db.raw("s.name || ' · ' || initcap(x.day) as name"),
        db.raw("array_position(array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::varchar[], x.day) as day_order")),
    usage: [],
  },
  'rotating-shifts': {
    table: 'rotating_shifts', label: 'Rotating shift', sortCol: 'x.name', searchCols: ['x.name'], steps: SHIFT_STEPS,
    list: () => db('rotating_shifts as x').select('x.id', 'x.name', stepsJson(SHIFT_STEPS)),
    usage: [{ table: 'rotating_shift_assigns', column: 'rotation_id', one: 'Rotating Shift Assign', many: 'Rotating Shift Assigns' }],
  },
  'work-types': {
    table: 'work_types', label: 'Work type', sortCol: 'x.name', searchCols: ['x.name'],
    list: () => db('work_types as x').select('x.id', 'x.name'),
    usage: [
      employees('employee_work_info', 'work_type_id'),
      { table: 'employee_contracts', column: 'work_type_id', one: 'contract', many: 'contracts' },
      { table: 'rotating_work_type_steps', column: 'work_type_id', one: 'rotating work type', many: 'rotating work types' },
      { table: 'work_type_requests', column: 'work_type_id', one: 'work type request', many: 'work type requests' },
    ],
  },
  'rotating-work-types': {
    table: 'rotating_work_types', label: 'Rotating work type', sortCol: 'x.name', searchCols: ['x.name'], steps: WORK_TYPE_STEPS,
    list: () => db('rotating_work_types as x').select('x.id', 'x.name', stepsJson(WORK_TYPE_STEPS)),
    usage: [{ table: 'rotating_work_type_assigns', column: 'rotation_id', one: 'Rotating Work Type Assign', many: 'Rotating Work Type Assigns' }],
  },
  'employee-types': {
    table: 'employee_types', label: 'Employee type', sortCol: 'x.name', searchCols: ['x.name'],
    list: () => db('employee_types as x').select('x.id', 'x.name'),
    usage: [employees('employee_work_info', 'employee_type_id')],
  },
  'employee-tags': {
    table: 'employee_tags', label: 'Tag', sortCol: 'x.name', searchCols: ['x.name'],
    list: () => db('employee_tags as x').select('x.id', 'x.name', 'x.color'),
    usage: [employees('employee_work_info_tags', 'tag_id')],
  },
  'additional-info-fields': {
    table: 'employee_additional_fields', label: 'Additional info field', sortCol: 'x.name', searchCols: ['x.name'],
    list: () => db('employee_additional_fields as x').select('x.id', 'x.name', 'x.field_type', 'x.options', 'x.is_required', 'x.help_text', 'x.is_active', 'x.sort_order'),
    usage: [],
  },
  'disciplinary-action-types': {
    table: 'disciplinary_action_types', label: 'Disciplinary action type', sortCol: 'x.name', searchCols: ['x.name', 'x.action_type'],
    list: () => db('disciplinary_action_types as x').select('x.id', 'x.name', 'x.action_type', 'x.block_login'),
    usage: [],
  },
};

export const configLabel = (type: ConfigType) => DEFS[type].label;
export const configSteps = (type: ConfigType) => DEFS[type].steps;

/** Employee → Configuration data access. */
export const configurationRepository = {
  list(type: ConfigType, queryBuilder: ConfigQuery) {
    const def = DEFS[type];
    const query = def.list();
    // Additional info fields keep the order HR gives them (as on the employee's Additional Info tab).
    if (type === 'additional-info-fields') query.orderBy('x.sort_order');
    query.orderBy(def.sortCol, queryBuilder.order);
    if (type === 'shift-schedules') query.orderBy('day_order');
    if (queryBuilder.search) {
      const like = `%${escapeLike(queryBuilder.search)}%`;
      query.where((condition) => def.searchCols.forEach((searchCol) => condition.orWhere(searchCol, 'ilike', like)));
    }
    return query;
  },

  findById(type: ConfigType, id: number) {
    return DEFS[type].list().where('x.id', id).first();
  },

  findNames(type: ConfigType, ids: number[]): Promise<{ id: number; name: string }[]> {
    return DEFS[type].list().whereIn('x.id', ids).then((rows: { id: number; name: string }[]) => rows.map(({ id, name }) => ({ id, name })));
  },

  /** Days a shift already has a schedule for. */
  async scheduledDays(shiftId: number): Promise<string[]> {
    return (await db('shift_schedules').where({ shift_id: shiftId }).pluck('day')) as string[];
  },

  /** How many of `ids` exist in `table` (to check the steps of a rotation). */
  async countExisting(table: string, ids: number[]) {
    const [row] = await db(table).whereIn('id', ids).count<{ count: string }[]>('* as count');
    return Number(row?.count ?? 0);
  },

  async create(type: ConfigType, row: Record<string, unknown>, trx: Knex.Transaction) {
    const [created] = await trx(DEFS[type].table).insert(row).returning('id');
    return (created as { id: number }).id;
  },

  async update(type: ConfigType, id: number, row: Record<string, unknown>, trx: Knex.Transaction) {
    return (await trx(DEFS[type].table).where({ id }).update({ ...row, updated_at: db.fn.now() })) > 0;
  },

  /** Replaces a rotation's steps with `refIds`, in order. */
  async setSteps(steps: Steps, parentId: number, refIds: number[], trx: Knex.Transaction) {
    await trx(steps.table).where(steps.parent, parentId).del();
    await trx(steps.table).insert(refIds.map((ref, index) => ({ [steps.parent]: parentId, position: index + 1, [steps.ref]: ref })));
  },

  /** "Used by 2 employees, 1 contract" per id; ids that aren't used are left out. */
  async usage(type: ConfigType, ids: number[]): Promise<Map<number, string[]>> {
    const out = new Map<number, string[]>();
    for (const usage of DEFS[type].usage) {
      const rows: { id: number; n: string }[] = await db(usage.table).whereIn(usage.column, ids).groupBy(usage.column).select(`${usage.column} as id`, db.raw('count(*) as n'));
      for (const row of rows) {
        const parsed = Number(row.n);
        out.set(row.id, [...(out.get(row.id) ?? []), `${parsed} ${parsed === 1 ? usage.one : usage.many}`]);
      }
    }
    return out;
  },

  remove(type: ConfigType, ids: number[]) {
    return db(DEFS[type].table).whereIn('id', ids).del();
  },

  transaction<T>(callback: (trx: Knex.Transaction) => Promise<T>) {
    return db.transaction(callback);
  },
};
