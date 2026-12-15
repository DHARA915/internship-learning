import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { EmployeeListItem, EmployeeListQuery } from '../../types/employee/employee.employees.types.js';
import type { EmployeeInput } from '../../validators/employee/employee.employees.validator.js';

const FULL_NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const SORT_COLUMNS: Record<string, string> = {
  full_name: 'full_name', email: 'email', badge_id: 'e.badge_id', job_position: 'jp.name', department: 'd.name',
  shift: 's.name', work_type: 'wt.name', employee_type: 'et.name', job_role: 'jr.name', reporting_manager: 'reporting_manager',
  company: 'c.name', date_joining: 'w.date_joining', phone: 'phone',
};
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);

/** Base query: employee + work info + lookup names. */
function baseQuery(trx: Knex = db) {
  return trx('employees as e')
    .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
    .leftJoin('departments as d', 'd.id', 'w.department_id')
    .leftJoin('job_positions as jp', 'jp.id', 'w.job_position_id')
    .leftJoin('job_roles as jr', 'jr.id', 'w.job_role_id')
    .leftJoin('work_types as wt', 'wt.id', 'w.work_type_id')
    .leftJoin('employee_types as et', 'et.id', 'w.employee_type_id')
    .leftJoin('shifts as s', 's.id', 'w.shift_id')
    .leftJoin('companies as c', 'c.id', 'w.company_id')
    .leftJoin('employees as m', 'm.id', 'w.reporting_manager_id');
}

/** Applies the access scope, search + filters (all values are bound parameters). */
function applyFilters(queryBuilder: Knex.QueryBuilder, employeeListQuery: Partial<EmployeeListQuery>, ctx: ScopeCtx) {
  applyEmployeeScope(queryBuilder, 'e.id', ctx);
  if (employeeListQuery.search) {
    const like = `%${escapeLike(employeeListQuery.search)}%`;
    queryBuilder.where((condition) => condition.whereRaw(`${FULL_NAME} ilike ?`, [like]).orWhere('e.badge_id', 'ilike', like)
      .orWhere('e.email', 'ilike', like).orWhere('w.email', 'ilike', like));
  }
  const exactFilters: [keyof EmployeeListQuery, string][] = [
    ['department_id', 'w.department_id'], ['job_position_id', 'w.job_position_id'], ['job_role_id', 'w.job_role_id'],
    ['work_type_id', 'w.work_type_id'], ['employee_type_id', 'w.employee_type_id'], ['shift_id', 'w.shift_id'],
    ['company_id', 'w.company_id'], ['reporting_manager_id', 'w.reporting_manager_id'], ['gender', 'e.gender'], ['is_active', 'e.is_active'],
  ];
  for (const [key, col] of exactFilters) if (employeeListQuery[key] !== undefined) queryBuilder.where(col, employeeListQuery[key] as never);
  if (employeeListQuery.email) {
    const like = `%${escapeLike(employeeListQuery.email)}%`;
    queryBuilder.where((condition) => condition.where('e.email', 'ilike', like).orWhere('w.email', 'ilike', like));
  }
  if (employeeListQuery.tag_id) queryBuilder.whereExists((currentQueryBuilder) => currentQueryBuilder.from('employee_work_info_tags as t').whereRaw('t.employee_id = e.id').where('t.tag_id', employeeListQuery.tag_id!));
  if (employeeListQuery.joined_from) queryBuilder.where('w.date_joining', '>=', employeeListQuery.joined_from);
  if (employeeListQuery.joined_to) queryBuilder.where('w.date_joining', '<=', employeeListQuery.joined_to);
  return queryBuilder;
}

const LIST_COLUMNS = [
  'e.id', 'e.badge_id', 'e.first_name', 'e.last_name', 'e.is_active', 'e.photo_url',
  db.raw(`${FULL_NAME} as full_name`),
  db.raw('coalesce(w.email, e.email) as email'),
  db.raw('coalesce(w.mobile, e.phone) as phone'),
  'jp.name as job_position', 'd.name as department', 's.name as shift', 'wt.name as work_type',
  'et.name as employee_type', 'jr.name as job_role', 'c.name as company', 'w.date_joining',
  db.raw("nullif(trim(m.first_name || ' ' || coalesce(m.last_name, '')), '') as reporting_manager"),
];

export const PERSONAL_COLS = ['badge_id', 'first_name', 'last_name', 'email', 'phone', 'gender', 'address', 'country', 'state', 'city', 'zip',
  'dob', 'qualification', 'experience', 'marital_status', 'children', 'emergency_contact', 'emergency_contact_name', 'emergency_contact_relation'] as const;

/** Personal fields (the "personal" field group); badge and names are public. */
export const PERSONAL_GROUP = PERSONAL_COLS.filter((col) => !['badge_id', 'first_name', 'last_name'].includes(col));

/** Which field groups a save may write. */
export interface SaveGroups { personal: boolean; bank: boolean }

async function saveRelated(trx: Knex.Transaction, employeeId: number, input: EmployeeInput, groups: SaveGroups) {
  const { tag_ids, ...work } = input.work;
  await trx('employee_work_info').insert({ employee_id: employeeId, ...work, updated_at: trx.fn.now() }).onConflict('employee_id').merge();
  await trx('employee_work_info_tags').where({ employee_id: employeeId }).del();
  if (tag_ids.length) await trx('employee_work_info_tags').insert(tag_ids.map((tag_id) => ({ employee_id: employeeId, tag_id })));
  if (!groups.bank) return;
  const bank = input.bank;
  if (bank && Object.values(bank).some(Boolean)) {
    await trx('employee_bank_details').insert({ employee_id: employeeId, ...bank, updated_at: trx.fn.now() }).onConflict('employee_id').merge();
  } else {
    await trx('employee_bank_details').where({ employee_id: employeeId }).del();
  }
}

/** Data access for employees. */
export const employeeRepository = {
  async list(employeeListQuery: EmployeeListQuery, ctx: ScopeCtx): Promise<{ rows: EmployeeListItem[]; total: number }> {
    const countQ = applyFilters(baseQuery(), employeeListQuery, ctx).count<{ count: string }[]>('e.id as count');
    const sortCol = SORT_COLUMNS[employeeListQuery.sort] ?? 'e.badge_id';
    const rowsQ = applyFilters(baseQuery(), employeeListQuery, ctx).select(LIST_COLUMNS)
      .orderByRaw(`${sortCol} ${employeeListQuery.order === 'desc' ? 'desc' : 'asc'} nulls last, e.id ${employeeListQuery.order === 'desc' ? 'desc' : 'asc'}`)
      .limit(employeeListQuery.per_page).offset((employeeListQuery.page - 1) * employeeListQuery.per_page);
    const [[countRow], rows] = await Promise.all([countQ, rowsQ]);
    return { rows: rows as EmployeeListItem[], total: Number(countRow?.count ?? 0) };
  },

  async listIds(employeeListQuery: Partial<EmployeeListQuery>, ctx: ScopeCtx): Promise<number[]> {
    const rows = await applyFilters(baseQuery(), employeeListQuery, ctx).select('e.id').orderBy('e.id');
    return rows.map((row: { id: number }) => row.id);
  },

  async exportRows(employeeListQuery: Partial<EmployeeListQuery>, ctx: ScopeCtx, ids?: number[]): Promise<EmployeeListItem[]> {
    const queryBuilder = applyFilters(baseQuery(), employeeListQuery, ctx).select(LIST_COLUMNS).orderBy('e.badge_id');
    if (ids?.length) queryBuilder.whereIn('e.id', ids);
    return queryBuilder as unknown as Promise<EmployeeListItem[]>;
  },

  async findById(id: number) {
    const employee = await db('employees').where({ id }).first();
    if (!employee) return null;
    const [work, bank, tags, names] = await Promise.all([
      db('employee_work_info').where({ employee_id: id }).first(),
      db('employee_bank_details').where({ employee_id: id }).first(),
      db('employee_work_info_tags').where({ employee_id: id }).pluck('tag_id'),
      baseQuery().where('e.id', id).first(LIST_COLUMNS),
    ]);
    return { employee, work: work ?? null, bank: bank ?? null, tag_ids: tags as number[], summary: names as EmployeeListItem };
  },

  /** Next badge in the EMP0001 sequence (ignores custom badges that don't follow the pattern). */
  async nextBadgeId(): Promise<string> {
    const row = await db('employees').whereRaw("badge_id ~ '^EMP[0-9]+$'")
      .max<{ max: number | null }>({ max: db.raw("substring(badge_id from 4)::int") }).first();
    return `EMP${String((row?.max ?? 0) + 1).padStart(4, '0')}`;
  },

  exists(id: number) {
    return db('employees').where({ id }).first('id');
  },

  /** The manager chain above `managerId` (them, their manager, …), used to stop reporting loops. */
  async managerChain(managerId: number): Promise<number[]> {
    const { rows } = await db.raw<{ rows: { id: number }[] }>(`
      with recursive up(id, depth) as (
        select ?::int, 0
        union all
        select w.reporting_manager_id, up.depth + 1 from up join employee_work_info w on w.employee_id = up.id
        where w.reporting_manager_id is not null and up.depth < 100
      ) cycle id set looped using path
      select id from up where not looped`, [managerId]);
    return rows.map((row) => row.id);
  },

  /** Which department a position belongs to, and which position a role belongs to. */
  async orgParents(positionId: number | null, roleId: number | null) {
    const [position, role] = await Promise.all([
      positionId ? db('job_positions').where({ id: positionId }).first<{ department_id: number }>('department_id') : undefined,
      roleId ? db('job_roles').where({ id: roleId }).first<{ job_position_id: number }>('job_position_id') : undefined,
    ]);
    return { positionDepartment: position?.department_id ?? null, rolePosition: role?.job_position_id ?? null };
  },

  async create(input: EmployeeInput): Promise<number> {
    return db.transaction(async (trx) => {
      const row = Object.fromEntries(PERSONAL_COLS.map((col) => [col, input.personal[col]]));
      const [{ id }] = await trx('employees').insert(row).returning('id');
      await saveRelated(trx, id, input, { personal: true, bank: true });
      return id as number;
    });
  },

  /** Saves an employee; field groups the caller may not edit are left as they are. */
  async update(id: number, input: EmployeeInput, groups: SaveGroups = { personal: true, bank: true }): Promise<void> {
    await db.transaction(async (trx) => {
      const cols = PERSONAL_COLS.filter((col) => groups.personal || !PERSONAL_GROUP.includes(col));
      const row = Object.fromEntries(cols.map((col) => [col, input.personal[col]]));
      await trx('employees').where({ id }).update({ ...row, updated_at: trx.fn.now() });
      await saveRelated(trx, id, input, groups);
    });
  },

  async setActive(ids: number[], isActive: boolean): Promise<number> {
    return db('employees').whereIn('id', ids).update({ is_active: isActive, updated_at: db.fn.now() });
  },

  /** Names of these employees, for the delete-confirmation dialog's label. */
  async names(ids: number[]): Promise<string[]> {
    return db('employees as e').whereIn('e.id', ids).orderBy('e.first_name').select(db.raw(`${FULL_NAME} as full_name`)).then((rows) => rows.map((row) => row.full_name as string));
  },

  /** What deleting these employees would remove along with them: every record their id cascades to, counted across all of them. */
  async usage(ids: number[]): Promise<{
    notes: number; documents: number; history: number; contracts: number; shiftRequests: number; workTypeRequests: number; documentRequests: number;
    workSchedules: number; rosterEntries: number; attendances: number; attendanceRequests: number; leaveRequests: number; leaveBalances: number; disciplinaryActions: number; userAccounts: string[];
  }> {
    const countIn = (table: string) => db(table).whereIn('employee_id', ids).count<{ count: string }[]>('employee_id as count').first().then((row) => Number(row?.count ?? 0));
    const [
      notes, documents, history, contracts, shiftRequests, workTypeRequests, documentRequests,
      rotatingShifts, rotatingWorkTypes, rosterEntries, attendances, attendanceRequests, leaveRequests, leaveBalances, disciplinaryActions, userAccounts,
    ] = await Promise.all([
      countIn('employee_notes'), countIn('employee_documents'), countIn('employee_history'), countIn('employee_contracts'),
      countIn('shift_requests'), countIn('work_type_requests'), countIn('document_request_items'),
      countIn('rotating_shift_assigns'), countIn('rotating_work_type_assigns'), countIn('shift_roster_entries'),
      countIn('attendances'), countIn('attendance_requests'), countIn('leave_requests'), countIn('leave_balances'), countIn('disciplinary_action_employees'),
      db('users').whereIn('employee_id', ids).orderBy('username').pluck<string[]>('username'),
    ]);
    return {
      notes, documents, history, contracts, shiftRequests, workTypeRequests, documentRequests,
      workSchedules: rotatingShifts + rotatingWorkTypes, rosterEntries, attendances, attendanceRequests, leaveRequests, leaveBalances, disciplinaryActions, userAccounts,
    };
  },

  /** Deletes employees; returns their photo paths so the files can be removed. */
  async remove(ids: number[]): Promise<{ deleted: number; photos: string[] }> {
    const photos: string[] = await db('employees').whereIn('id', ids).whereNotNull('photo_url').pluck('photo_url');
    const deleted = await db('employees').whereIn('id', ids).del();
    return { deleted, photos };
  },

  async getPhoto(id: number): Promise<string | null | undefined> {
    const row = await db('employees').where({ id }).first('photo_url');
    return row ? (row.photo_url as string | null) : undefined;
  },

  async setPhoto(id: number, photoUrl: string | null): Promise<void> {
    await db('employees').where({ id }).update({ photo_url: photoUrl, updated_at: db.fn.now() });
  },
};
