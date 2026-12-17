import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { SalaryComponentKind, SalaryComponentCalcType } from '../../types/payroll/payroll.salaryComponent.types.js';
import type { SalaryStructure, SalaryStructureLineInput, SalaryStructureLineRow } from '../../types/payroll/payroll.salaryStructure.types.js';
import type { SalaryStructureInput, SalaryStructureQuery } from '../../validators/payroll/payroll.salaryStructure.validator.js';

const COLUMNS = ['id', 'name', 'description', 'is_active', 'created_at', 'updated_at'];

export interface ComponentChoice { id: number; name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; is_active: boolean }

export const salaryStructureRepository = {
  async list(filters: SalaryStructureQuery): Promise<SalaryStructure[]> {
    const query = db('salary_structures').select(...COLUMNS);
    if (filters.search) query.where((inner) => inner.whereILike('name', escapeLike(filters.search!)).orWhereILike('description', escapeLike(filters.search!)));
    if (filters.active) query.where({ is_active: filters.active === 'true' });
    return query.orderByRaw(`lower(name) ${filters.order === 'desc' ? 'desc' : 'asc'}`);
  },

  async findById(id: number): Promise<SalaryStructure | undefined> {
    return db('salary_structures').select(...COLUMNS).where({ id }).first();
  },

  /** The component rows of these structures with each component's own definition (allowances first, then by name). */
  async lines(structureIds: number[]): Promise<SalaryStructureLineRow[]> {
    if (!structureIds.length) return [];
    const rows = await db('salary_structure_components as link')
      .join('salary_components as component', 'component.id', 'link.component_id')
      .whereIn('link.structure_id', structureIds)
      .select('link.structure_id', 'link.component_id', 'component.name', 'component.kind', 'component.calc_type', 'component.value', 'link.value_override', 'component.is_active as component_active')
      .orderByRaw("component.kind asc, lower(component.name) asc");
    return rows.map((row) => ({ ...row, value: Number(row.value), value_override: row.value_override === null ? null : Number(row.value_override) }));
  },

  /** The components with these ids, to check they exist and are still offered. */
  async componentsByIds(ids: number[]): Promise<ComponentChoice[]> {
    if (!ids.length) return [];
    return db('salary_components').whereIn('id', ids).select('id', 'name', 'kind', 'calc_type', 'is_active');
  },

  /** The components already in this structure (an archived one stays allowed there). */
  async componentIdsOf(structureId: number): Promise<number[]> {
    return (await db('salary_structure_components').where({ structure_id: structureId }).select('component_id')).map((row) => row.component_id as number);
  },

  async nameTaken(name: string, exceptId?: number): Promise<boolean> {
    const query = db('salary_structures').whereRaw('lower(name) = lower(?)', [name]);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  /** The structure and its component rows, saved together. */
  async create(input: SalaryStructureInput, userId: number): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('salary_structures').insert({ name: input.name, description: input.description, created_by: userId }).returning('id');
      await insertLines(trx, created.id as number, input.components);
      return created.id as number;
    });
  },

  /** Details, and the component rows replaced as a whole, in one transaction. */
  async update(id: number, input: SalaryStructureInput): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('salary_structures').where({ id }).update({ name: input.name, description: input.description, updated_at: db.fn.now() });
      await trx('salary_structure_components').where({ structure_id: id }).delete();
      await insertLines(trx, id, input.components);
    });
  },

  async setActive(id: number, isActive: boolean): Promise<void> {
    await db('salary_structures').where({ id }).update({ is_active: isActive, updated_at: db.fn.now() });
  },

  /** What still refers to this structure. Contracts join in step 2, when they point at a structure. */
  async usage(_id: number): Promise<{ count: number; label: string }[]> {
    return [];
  },

  async remove(id: number): Promise<void> {
    await db('salary_structures').where({ id }).delete();
  },
};

async function insertLines(trx: Knex.Transaction, structureId: number, lines: SalaryStructureLineInput[]) {
  if (!lines.length) return;
  await trx('salary_structure_components').insert(lines.map((line) => ({ structure_id: structureId, component_id: line.component_id, value_override: line.value_override })));
}
