import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { SalaryComponentKind, SalaryComponentCalcType } from '../../types/payroll/payroll.salaryComponent.types.js';
import type { SalaryStructure, SalaryStructureLine } from '../../types/payroll/payroll.salaryStructure.types.js';
import type { SalaryStructureInput, SalaryStructureQuery } from '../../validators/payroll/payroll.salaryStructure.validator.js';

const COLUMNS = ['id', 'name', 'description', 'pay_type', 'basic_percent', 'is_active', 'created_at', 'updated_at'];

export interface ComponentChoice { id: number; name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; value: number; is_active: boolean }

export const salaryStructureRepository = {
  async list(filters: SalaryStructureQuery): Promise<SalaryStructure[]> {
    const query = db('salary_structures').select(...COLUMNS);
    if (filters.search) query.where((inner) => inner.whereILike('name', escapeLike(filters.search!)).orWhereILike('description', escapeLike(filters.search!)));
    if (filters.active) query.where({ is_active: filters.active === 'true' });
    const rows = await query.orderByRaw(`lower(name) ${filters.order === 'desc' ? 'desc' : 'asc'}`);
    return rows.map((row) => ({ ...row, basic_percent: row.basic_percent === null ? null : Number(row.basic_percent) }));
  },

  async findById(id: number): Promise<SalaryStructure | undefined> {
    const row = await db('salary_structures').select(...COLUMNS).where({ id }).first();
    return row && { ...row, basic_percent: row.basic_percent === null ? null : Number(row.basic_percent) };
  },

  /** The component rows of these structures with each component's own definition (allowances first, then by name). */
  async lines(structureIds: number[]): Promise<SalaryStructureLine[]> {
    if (!structureIds.length) return [];
    const rows = await db('salary_structure_components as link')
      .join('salary_components as component', 'component.id', 'link.component_id')
      .whereIn('link.structure_id', structureIds)
      .select('link.structure_id', 'link.component_id', 'component.name', 'component.kind', 'component.calc_type', 'component.value', 'component.is_active as component_active')
      .orderByRaw("component.kind asc, lower(component.name) asc");
    return rows.map((row) => ({ ...row, value: Number(row.value) }));
  },

  /** The components with these ids, to check they exist and are still offered. */
  async componentsByIds(ids: number[]): Promise<ComponentChoice[]> {
    if (!ids.length) return [];
    const rows = await db('salary_components').whereIn('id', ids).select('id', 'name', 'kind', 'calc_type', 'value', 'is_active');
    return rows.map((row) => ({ ...row, value: Number(row.value) }));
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

  /** The structure and its components, saved together. */
  async create(input: SalaryStructureInput, userId: number): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('salary_structures').insert({ name: input.name, description: input.description, pay_type: input.pay_type, basic_percent: input.basic_percent, is_active: input.is_active, created_by: userId }).returning('id');
      await insertLinks(trx, created.id as number, input.component_ids);
      return created.id as number;
    });
  },

  /** Details, and the components replaced as a whole, in one transaction. */
  async update(id: number, input: SalaryStructureInput): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('salary_structures').where({ id }).update({ name: input.name, description: input.description, pay_type: input.pay_type, basic_percent: input.basic_percent, is_active: input.is_active, updated_at: db.fn.now() });
      await trx('salary_structure_components').where({ structure_id: id }).delete();
      await insertLinks(trx, id, input.component_ids);
    });
  },

  async setActive(id: number, isActive: boolean): Promise<void> {
    await db('salary_structures').where({ id }).update({ is_active: isActive, updated_at: db.fn.now() });
  },

  /** What still refers to this structure: the contracts that point at it. */
  async usage(id: number): Promise<{ count: number; label: string }[]> {
    const row = await db('employee_contracts').where({ salary_structure_id: id }).count<{ count: string }>('id as count').first();
    const count = Number(row?.count ?? 0);
    return count ? [{ count, label: count === 1 ? 'contract' : 'contracts' }] : [];
  },

  /** How many contracts use each of these structures (structures nobody uses are absent). */
  async contractCounts(structureIds: number[]): Promise<Map<number, number>> {
    if (!structureIds.length) return new Map();
    const rows = await db('employee_contracts').whereIn('salary_structure_id', structureIds).groupBy('salary_structure_id')
      .select('salary_structure_id').count<{ salary_structure_id: number; count: string }[]>('id as count');
    return new Map(rows.map((row) => [row.salary_structure_id, Number(row.count)]));
  },

  /** The structures a contract can pick: id, name and whether it is still offered. */
  async options(): Promise<{ id: number; name: string; is_active: boolean; pay_type: 'monthly' | 'hourly' }[]> {
    return db('salary_structures').select('id', 'name', 'is_active', 'pay_type').orderByRaw('is_active desc, lower(name) asc');
  },

  /** How many contracts of the other wage type use this structure (a structure's pay type can't change under them). */
  async contractsOfType(id: number, wageType: 'monthly' | 'hourly'): Promise<number> {
    const row = await db('employee_contracts').where({ salary_structure_id: id, wage_type: wageType }).count<{ count: string }>('id as count').first();
    return Number(row?.count ?? 0);
  },

  /** The Monthly contracts that still pay with this structure (draft and active ones), with the CTC each splits. */
  async monthlyContracts(structureId: number): Promise<{ contract_name: string; annual_ctc: number }[]> {
    const rows = await db('employee_contracts').where({ salary_structure_id: structureId, wage_type: 'monthly' }).whereIn('contract_status', ['draft', 'active']).select('contract_name', 'annual_ctc');
    return rows.map((row) => ({ contract_name: row.contract_name as string, annual_ctc: Number(row.annual_ctc) }));
  },

  /** The structures that contain this component. */
  async idsWithComponent(componentId: number): Promise<number[]> {
    return db('salary_structure_components').where({ component_id: componentId }).pluck('structure_id');
  },

  async remove(id: number): Promise<void> {
    await db('salary_structures').where({ id }).delete();
  },
};

async function insertLinks(trx: Knex.Transaction, structureId: number, componentIds: number[]) {
  if (!componentIds.length) return;
  await trx('salary_structure_components').insert(componentIds.map((componentId) => ({ structure_id: structureId, component_id: componentId })));
}
