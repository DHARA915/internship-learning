import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { salaryStructureRepository as repo } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { salaryStructureSchema, type SalaryStructureInput, type SalaryStructureQuery } from '../../validators/payroll/payroll.salaryStructure.validator.js';
import type {
  SalaryStructure, SalaryStructureDetail, SalaryStructureLine, SalaryStructureLineRow, SalaryStructureListItem,
} from '../../types/payroll/payroll.salaryStructure.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { SAMPLE_BASIC, computeComponentAmount, summarizeLines } from './payroll.calculation.js';
import { audit, payrollChanged } from './payroll.shared.js';

const keys = PERMISSION_KEYS.salaryStructure;

/** A structure's lines worked out on the sample basic: the value that counts is the override, else the component's own. */
const workedOut = (rows: SalaryStructureLineRow[]): SalaryStructureLine[] => rows.map((row) => {
  const effective = row.value_override ?? row.value;
  return { ...row, effective_value: effective, amount: computeComponentAmount(SAMPLE_BASIC, row.calc_type, effective) };
});

async function findOr404(id: number): Promise<SalaryStructure> {
  const row = await repo.findById(id);
  if (!row) throw AppError.notFound('This salary structure no longer exists. Reload the list to see the current ones.');
  return row;
}

/** The body, checked: the name is free, every component exists and is still offered, and each override fits its component's type. */
async function parse(body: unknown, exceptId?: number): Promise<SalaryStructureInput> {
  const input = salaryStructureSchema.parse(body);
  if (await repo.nameTaken(input.name, exceptId)) {
    throw AppError.conflict(`A salary structure named "${input.name}" already exists. Edit it, or use another name.`);
  }
  const choices = await repo.componentsByIds(input.components.map((line) => line.component_id));
  const kept = new Set(exceptId ? await repo.componentIdsOf(exceptId) : []);
  const errors: Record<string, string> = {};
  input.components.forEach((line, index) => {
    const choice = choices.find((entry) => entry.id === line.component_id);
    if (!choice) { errors[`components.${index}.component_id`] = 'This allowance or deduction no longer exists. Choose another.'; return; }
    if (!choice.is_active && !kept.has(choice.id)) errors[`components.${index}.component_id`] = `"${choice.name}" is archived. Choose an active one.`;
    const override = line.value_override;
    if (override !== null && choice.calc_type === 'percent_of_basic' && (override <= 0 || override > 100)) {
      errors[`components.${index}.value_override`] = 'A percent must be above 0 and at most 100';
    }
  });
  if (Object.keys(errors).length) throw invalid(errors);
  return input;
}

/** One structure with every line worked out, without a permission check: the callers have already checked the key that let them in. */
async function detailOf(id: number): Promise<SalaryStructureDetail> {
  const structure = await findOr404(id);
  const lines = workedOut(await repo.lines([id]));
  return { ...structure, basic: SAMPLE_BASIC, lines, totals: summarizeLines(SAMPLE_BASIC, lines), used_in: (await repo.usage(id)).filter((use) => use.count > 0) };
}

/** Payroll → Configuration → Salary Structures: HR executive views, HR manager and Admin manage. */
export const salaryStructureService = {
  /** Lists the structures with how many components each has and what the allowances and deductions come to on the sample basic. */
  async list(access: ResolvedAccess, query: SalaryStructureQuery): Promise<SalaryStructureListItem[]> {
    accessService.require(access, keys.view);
    const structures = await repo.list(query);
    const lines = workedOut(await repo.lines(structures.map((structure) => structure.id)));
    return structures.map((structure) => {
      const own = lines.filter((line) => line.structure_id === structure.id);
      const totals = summarizeLines(SAMPLE_BASIC, own);
      return { ...structure, component_count: own.length, allowances_total: totals.allowances, deductions_total: totals.deductions };
    });
  },

  /** One structure with every line, its amount on the sample basic, the totals and what uses it. */
  async get(access: ResolvedAccess, id: number): Promise<SalaryStructureDetail> {
    accessService.require(access, keys.view);
    return detailOf(id);
  },

  /** Adds a structure with its components in one go. */
  async create(actor: Actor, body: unknown): Promise<SalaryStructureDetail> {
    accessService.require(actor.access, keys.create);
    const input = await parse(body);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'salary_structure', 'create', id, { name: input.name, components: input.components.length });
    payrollChanged();
    return detailOf(id);
  },

  /** Edits the details and replaces the component set. Payslips made afterwards use the new set; confirmed ones never change. */
  async update(actor: Actor, id: number, body: unknown): Promise<SalaryStructureDetail> {
    accessService.require(actor.access, keys.edit);
    await findOr404(id);
    const input = await parse(body, id);
    await repo.update(id, input);
    await audit(actor, 'salary_structure', 'update', id, { name: input.name, components: input.components.length });
    payrollChanged();
    return detailOf(id);
  },

  /** Archives or restores: an archived structure can't be picked on new contracts, existing contracts keep working. */
  async setActive(actor: Actor, id: number, isActive: boolean): Promise<SalaryStructureDetail> {
    accessService.require(actor.access, keys.edit);
    const row = await findOr404(id);
    if (row.is_active !== isActive) {
      await repo.setActive(id, isActive);
      await audit(actor, 'salary_structure', isActive ? 'restore' : 'archive', id, { name: row.name });
      payrollChanged();
    }
    return detailOf(id);
  },

  /** Deletes a structure; refused (409, naming what uses it) while a contract points at it. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const row = await findOr404(id);
    const usage = (await repo.usage(id)).filter((use) => use.count > 0);
    if (usage.length) {
      const used = usage.map((use) => `${use.count} ${use.label}`).join(' and ');
      throw AppError.conflict(`"${row.name}" is already in use (${used}), so it can't be deleted. Archive it instead: it stays on those contracts, but can't be picked for new ones.`);
    }
    await repo.remove(id);
    await audit(actor, 'salary_structure', 'delete', id, { name: row.name });
    payrollChanged();
    return { id };
  },
};
