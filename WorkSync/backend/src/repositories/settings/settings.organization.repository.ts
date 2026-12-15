import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { OrgQuery, OrgType } from '../../validators/settings/settings.organization.validator.js';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);

interface Usage { table: string; column: string; one: string; many: string }

/** Table, list query and "where is it used" for each Organization list. */
const DEFS: Record<OrgType, { table: string; label: string; list: () => Knex.QueryBuilder; searchCols: string[]; usage: Usage[] }> = {
  companies: {
    table: 'companies', label: 'Company',
    list: () => db('companies as x').select('x.id', 'x.name', 'x.is_hq', 'x.address', 'x.country', 'x.state', 'x.city', 'x.zip'),
    searchCols: ['x.name', 'x.city', 'x.country'],
    usage: [{ table: 'employee_work_info', column: 'company_id', one: 'employee', many: 'employees' }],
  },
  departments: {
    table: 'departments', label: 'Department',
    list: () => db('departments as x').leftJoin('employees as m', 'm.id', 'x.manager_id')
      .select('x.id', 'x.name', 'x.manager_id', db.raw("trim(m.first_name || ' ' || coalesce(m.last_name, '')) as manager_name")),
    searchCols: ['x.name'],
    usage: [
      { table: 'employee_work_info', column: 'department_id', one: 'employee', many: 'employees' },
      { table: 'job_positions', column: 'department_id', one: 'job position', many: 'job positions' },
      { table: 'employee_contracts', column: 'department_id', one: 'contract', many: 'contracts' },
    ],
  },
  'job-positions': {
    table: 'job_positions', label: 'Job position',
    list: () => db('job_positions as x').join('departments as d', 'd.id', 'x.department_id')
      .select('x.id', 'x.name', 'x.department_id', 'd.name as department_name'),
    searchCols: ['x.name', 'd.name'],
    usage: [
      { table: 'employee_work_info', column: 'job_position_id', one: 'employee', many: 'employees' },
      { table: 'job_roles', column: 'job_position_id', one: 'job role', many: 'job roles' },
      { table: 'employee_contracts', column: 'job_position_id', one: 'contract', many: 'contracts' },
    ],
  },
  'job-roles': {
    table: 'job_roles', label: 'Job role',
    list: () => db('job_roles as x').join('job_positions as p', 'p.id', 'x.job_position_id').join('departments as d', 'd.id', 'p.department_id')
      .select('x.id', 'x.name', 'x.job_position_id', 'p.name as job_position_name', 'd.name as department_name'),
    searchCols: ['x.name', 'p.name'],
    usage: [
      { table: 'employee_work_info', column: 'job_role_id', one: 'employee', many: 'employees' },
      { table: 'employee_contracts', column: 'job_role_id', one: 'contract', many: 'contracts' },
    ],
  },
};

export const orgLabel = (type: OrgType) => DEFS[type].label;

/** Settings → Organization data access. */
export const organizationRepository = {
  list(type: OrgType, queryBuilder: OrgQuery) {
    const def = DEFS[type];
    const query = def.list().orderBy('x.name', queryBuilder.order);
    if (queryBuilder.search) {
      const like = `%${escapeLike(queryBuilder.search)}%`;
      query.where((condition) => def.searchCols.forEach((searchCol) => condition.orWhere(searchCol, 'ilike', like)));
    }
    return query;
  },

  findById(type: OrgType, id: number) {
    return DEFS[type].list().where('x.id', id).first();
  },

  findNames(type: OrgType, ids: number[]): Promise<{ id: number; name: string }[]> {
    return db(DEFS[type].table).whereIn('id', ids).select('id', 'name');
  },

  async create(type: OrgType, row: Record<string, unknown>, trx?: Knex.Transaction) {
    const [created] = await (trx ?? db)(DEFS[type].table).insert(row).returning('id');
    return (created as { id: number }).id;
  },

  async update(type: OrgType, id: number, row: Record<string, unknown>, trx?: Knex.Transaction) {
    return (await (trx ?? db)(DEFS[type].table).where({ id }).update({ ...row, updated_at: db.fn.now() })) > 0;
  },

  /** Only one company can be the headquarters. */
  clearHq(exceptId: number | null, trx: Knex.Transaction) {
    return trx('companies').where('is_hq', true).modify((queryBuilder) => { if (exceptId) queryBuilder.whereNot('id', exceptId); }).update({ is_hq: false });
  },

  /** Each of this type's usage tables, with how many rows across all `ids` use it (for the delete-confirmation dialog's blocked groups). */
  async blockedCounts(type: OrgType, ids: number[]): Promise<{ key: string; label: string; count: number }[]> {
    return Promise.all(DEFS[type].usage.map(async (usage) => {
      const row = await db(usage.table).whereIn(usage.column, ids).count<{ count: string }>('* as count').first();
      return { key: usage.table, label: usage.many.replace(/^./, (ch) => ch.toUpperCase()), count: Number(row?.count ?? 0) };
    }));
  },

  /** "Used by 2 employees, 1 job position" per id; ids that aren't used are left out. */
  async usage(type: OrgType, ids: number[]): Promise<Map<number, string[]>> {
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

  async remove(type: OrgType, ids: number[]) {
    return db(DEFS[type].table).whereIn('id', ids).del();
  },

  /**
   * Holidays, policies and restricted periods whose audience still names these departments or job positions (removed
   * from their audience lists along with them): only departments and job positions are ever in an audience.
   */
  async audienceUsage(type: OrgType, ids: number[]): Promise<{ holidays: string[]; policies: string[]; restrictedPeriods: string[] }> {
    if (type !== 'departments' && type !== 'job-positions') return { holidays: [], policies: [], restrictedPeriods: [] };
    const column = type === 'departments' ? 'department_id' : 'job_position_id';
    const periodTable = type === 'departments' ? 'restricted_period_departments' : 'restricted_period_job_positions';
    const [holidays, policies, restrictedPeriods] = await Promise.all([
      db('holiday_audiences as a').join('holidays as h', 'h.id', 'a.holiday_id').whereIn(`a.${column}`, ids).groupBy('h.id', 'h.name').orderBy('h.id').pluck<string[]>('h.name'),
      db('policy_audiences as a').join('policies as p', 'p.id', 'a.policy_id').whereIn(`a.${column}`, ids).groupBy('p.id', 'p.title').orderBy('p.id').pluck<string[]>('p.title'),
      db(`${periodTable} as a`).join('restricted_periods as r', 'r.id', 'a.period_id').whereIn(`a.${column}`, ids).groupBy('r.id', 'r.title').orderBy('r.id').pluck<string[]>('r.title'),
    ]);
    return { holidays, policies, restrictedPeriods };
  },

  transaction<T>(callback: (trx: Knex.Transaction) => Promise<T>) {
    return db.transaction(callback);
  },

  activeEmployeeExists(id: number) {
    return db('employees').where({ id, is_active: true }).first('id').then(Boolean);
  },
};
