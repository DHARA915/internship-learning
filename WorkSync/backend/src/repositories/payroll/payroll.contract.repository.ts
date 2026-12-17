import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';
import type { ContractListItem, ContractRow, ContractSummary } from '../../types/payroll/payroll.contract.types.js';

const MONEY = ['wage', 'hourly_wage', 'monthly_ctc', 'deduction_for_one_leave_amount'] as const;
/** pg returns numeric as string → numbers for the API. */
const toNumbers = <T extends Record<string, unknown>>(row: T): T => {
  const out: Record<string, unknown> = { ...row };
  for (const moneyField of MONEY) if (moneyField in out && out[moneyField] !== null) out[moneyField] = Number(out[moneyField]);
  return out as T;
};
const EMPLOYEE_NAME = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";
const escapeLike = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);
const SORT: Record<ContractListQuery['sort'], string> = {
  contract_name: 'c.contract_name', employee: 'employee_name', contract_start_date: 'c.contract_start_date',
  contract_end_date: 'c.contract_end_date', wage: 'c.wage', contract_status: 'c.contract_status',
};
const LIST_COLUMNS = [
  'c.id', 'c.contract_name', 'c.contract_status', 'c.contract_start_date', 'c.contract_end_date', 'c.wage_type', 'c.pay_frequency',
  'c.wage', 'c.filing_status', 'c.salary_structure_id', 'ss.name as salary_structure', 'c.employee_id',
  db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id as employee_badge_id', 'e.photo_url as employee_photo_url',
];

function baseQuery() {
  return db('employee_contracts as c').join('employees as e', 'e.id', 'c.employee_id').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
    .leftJoin('salary_structures as ss', 'ss.id', 'c.salary_structure_id');
}

/** Access scope, search + filters; every value is a bound parameter. */
function applyFilters(queryBuilder: Knex.QueryBuilder, filters: Partial<ContractListQuery>, ctx: ScopeCtx) {
  applyEmployeeScope(queryBuilder, 'c.employee_id', ctx);
  if (filters.search) {
    const like = `%${escapeLike(filters.search)}%`;
    queryBuilder.where((condition) => condition.where('c.contract_name', 'ilike', like).orWhereRaw(`${EMPLOYEE_NAME} ilike ?`, [like]).orWhere('e.badge_id', 'ilike', like));
  }
  const exactFilters: [keyof ContractListQuery, string][] = [
    ['employee_id', 'c.employee_id'], ['wage_type', 'c.wage_type'], ['filing_status', 'c.filing_status'], ['pay_frequency', 'c.pay_frequency'],
    ['department_id', 'c.department_id'], ['job_position_id', 'c.job_position_id'], ['job_role_id', 'c.job_role_id'],
    ['shift_id', 'c.shift_id'], ['work_type_id', 'c.work_type_id'], ['company_id', 'w.company_id'],
  ];
  for (const [key, col] of exactFilters) if (filters[key] !== undefined) queryBuilder.where(col, filters[key] as never);
  if (filters.contract_status?.length) queryBuilder.whereIn('c.contract_status', filters.contract_status);
  if (filters.start_from) queryBuilder.where('c.contract_start_date', '>=', filters.start_from);
  if (filters.start_to) queryBuilder.where('c.contract_start_date', '<=', filters.start_to);
  if (filters.end_from) queryBuilder.where('c.contract_end_date', '>=', filters.end_from);
  if (filters.end_to) queryBuilder.where('c.contract_end_date', '<=', filters.end_to);
  if (filters.wage_min !== undefined) queryBuilder.where('c.wage', '>=', filters.wage_min);
  if (filters.wage_max !== undefined) queryBuilder.where('c.wage', '<=', filters.wage_max);
  return queryBuilder;
}

export const contractRepository = {
  async list(filters: ContractListQuery, ctx: ScopeCtx): Promise<{ rows: ContractListItem[]; total: number }> {
    const dir = filters.order === 'desc' ? 'desc' : 'asc';
    const countQ = applyFilters(baseQuery(), filters, ctx).count<{ count: string }[]>('c.id as count');
    const rowsQ = applyFilters(baseQuery(), filters, ctx).select(LIST_COLUMNS)
      .orderByRaw(`${SORT[filters.sort]} ${dir} nulls last, c.id ${dir}`).limit(filters.per_page).offset((filters.page - 1) * filters.per_page);
    const [[countRow], rows] = await Promise.all([countQ, rowsQ]);
    return { rows: rows.map(toNumbers) as ContractListItem[], total: Number(countRow?.count ?? 0) };
  },

  async listIds(filters: Partial<ContractListQuery>, ctx: ScopeCtx): Promise<number[]> {
    return (await applyFilters(baseQuery(), filters, ctx).select('c.id').orderBy('c.id')).map((row: { id: number }) => row.id);
  },

  async exportRows(filters: Partial<ContractListQuery>, ctx: ScopeCtx, ids?: number[]): Promise<ContractListItem[]> {
    const queryBuilder = applyFilters(baseQuery(), filters, ctx).select(LIST_COLUMNS).orderBy('c.contract_start_date', 'desc');
    if (ids?.length) queryBuilder.whereIn('c.id', ids);
    return (await queryBuilder).map(toNumbers) as ContractListItem[];
  },

  async findById(id: number): Promise<ContractRow | undefined> {
    const row = await db('employee_contracts as c')
      .join('employees as e', 'e.id', 'c.employee_id')
      .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
      .leftJoin('job_positions as ejp', 'ejp.id', 'w.job_position_id')
      .leftJoin('departments as ed', 'ed.id', 'w.department_id')
      .leftJoin('departments as d', 'd.id', 'c.department_id')
      .leftJoin('job_positions as jp', 'jp.id', 'c.job_position_id')
      .leftJoin('job_roles as jr', 'jr.id', 'c.job_role_id')
      .leftJoin('shifts as s', 's.id', 'c.shift_id')
      .leftJoin('work_types as wt', 'wt.id', 'c.work_type_id')
      .leftJoin('salary_structures as ss', 'ss.id', 'c.salary_structure_id')
      .select('c.*', 'ss.name as salary_structure', db.raw(`${EMPLOYEE_NAME} as employee_name`), 'e.badge_id as employee_badge_id', 'e.photo_url as employee_photo_url',
        'ejp.name as employee_job_position', 'ed.name as employee_department',
        'd.name as department', 'jp.name as job_position', 'jr.name as job_role', 's.name as shift', 'wt.name as work_type')
      .where('c.id', id).first();
    return row && toNumbers(row);
  },

  /** The contract whose salary shows on the employee form: the active one, otherwise the latest. */
  async currentForEmployee(employeeId: number): Promise<ContractSummary | null> {
    const row = await db('employee_contracts')
      .select('id', 'contract_name', 'contract_status', 'wage', 'monthly_ctc', 'hourly_wage')
      .where({ employee_id: employeeId })
      .orderByRaw("contract_status = 'active' desc, contract_start_date desc, id desc").first();
    return row ? toNumbers(row) : null;
  },

  async create(input: ContractInput): Promise<number> {
    const [row] = await db('employee_contracts').insert(input).returning('id');
    return row.id;
  },

  async update(id: number, input: ContractInput): Promise<boolean> {
    return (await db('employee_contracts').where({ id }).update({ ...input, updated_at: db.fn.now() })) > 0;
  },

  async setStatus(id: number, status: string): Promise<boolean> {
    return (await db('employee_contracts').where({ id }).update({ contract_status: status, updated_at: db.fn.now() })) > 0;
  },

  /** Deletes and returns the documents of the deleted contracts (to remove the files). */
  async remove(ids: number[]): Promise<{ deleted: number; documents: string[] }> {
    const rows = await db('employee_contracts').whereIn('id', ids).delete().returning('contract_document');
    return { deleted: rows.length, documents: rows.map((row: { contract_document: string | null }) => row.contract_document).filter(Boolean) as string[] };
  },

  /** undefined = no such contract; null = no document. */
  /** Employee id of each contract (for access checks). */
  employeeIds(ids: number[]): Promise<number[]> {
    return db('employee_contracts').whereIn('id', ids).pluck('employee_id');
  },

  async getDocument(id: number): Promise<string | null | undefined> {
    const row = await db('employee_contracts').select('contract_document').where({ id }).first();
    return row ? row.contract_document : undefined;
  },

  async setDocument(id: number, url: string | null) {
    await db('employee_contracts').where({ id }).update({ contract_document: url, updated_at: db.fn.now() });
  },
};
