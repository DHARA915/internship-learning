import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { SalaryComponent, SalaryComponentKind, SalaryComponentUsage } from '../../types/payroll/payroll.salaryComponent.types.js';
import type { SalaryComponentInput, SalaryComponentQuery } from '../../validators/payroll/payroll.salaryComponent.validator.js';

const COLUMNS = ['id', 'name', 'kind', 'calc_type', 'value', 'description', 'is_active', 'created_at', 'updated_at'];

/** Postgres returns `numeric` as text; the API sends a number. */
const toRow = (row: Record<string, unknown>) => ({ ...row, value: Number(row.value) }) as unknown as SalaryComponent;

export const salaryComponentRepository = {
  async list(filters: SalaryComponentQuery): Promise<SalaryComponent[]> {
    const query = db('salary_components').select(...COLUMNS);
    if (filters.kind) query.where({ kind: filters.kind });
    if (filters.search) query.where((inner) => inner.whereILike('name', escapeLike(filters.search!)).orWhereILike('description', escapeLike(filters.search!)));
    if (filters.active) query.where({ is_active: filters.active === 'true' });
    const rows = await query.orderByRaw(`lower(name) ${filters.order === 'desc' ? 'desc' : 'asc'}`);
    return rows.map(toRow);
  },

  async findById(id: number): Promise<SalaryComponent | undefined> {
    const row = await db('salary_components').select(...COLUMNS).where({ id }).first();
    return row ? toRow(row) : undefined;
  },

  /** Another component of the same kind already has this name (capitals ignored). */
  async nameTaken(kind: SalaryComponentKind, name: string, exceptId?: number): Promise<boolean> {
    const query = db('salary_components').where({ kind }).whereRaw('lower(name) = lower(?)', [name]);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async create(input: SalaryComponentInput, userId: number): Promise<number> {
    const [created] = await db('salary_components').insert({ ...input, created_by: userId }).returning('id');
    return created.id as number;
  },

  /** The kind never changes, so it is not written. */
  async update(id: number, input: SalaryComponentInput): Promise<void> {
    const { name, calc_type, value, description, is_active: isActive } = input;
    await db('salary_components').where({ id }).update({ name, calc_type, value, description, ...(isActive === undefined ? {} : { is_active: isActive }), updated_at: db.fn.now() });
  },

  async setActive(id: number, isActive: boolean): Promise<void> {
    await db('salary_components').where({ id }).update({ is_active: isActive, updated_at: db.fn.now() });
  },

  /** What still refers to this component: the salary structures that have it. */
  async usage(id: number): Promise<SalaryComponentUsage[]> {
    const row = await db('salary_structure_components').where({ component_id: id }).count<{ count: string }>('id as count').first();
    const count = Number(row?.count ?? 0);
    return count ? [{ count, label: count === 1 ? 'salary structure' : 'salary structures' }] : [];
  },

  async remove(id: number): Promise<void> {
    await db('salary_components').where({ id }).delete();
  },
};
