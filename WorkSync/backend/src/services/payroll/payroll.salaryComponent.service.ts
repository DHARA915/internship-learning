import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { salaryComponentRepository as repo } from '../../repositories/payroll/payroll.salaryComponent.repository.js';
import { salaryComponentSchema, type SalaryComponentQuery } from '../../validators/payroll/payroll.salaryComponent.validator.js';
import type { SalaryComponent } from '../../types/payroll/payroll.salaryComponent.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { salaryStructureRepository as structureRepo } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { contractsThatNoLongerFit, unprocessable } from './payroll.fit.js';
import { audit, payrollChanged } from './payroll.shared.js';

const keys = PERMISSION_KEYS.salaryComponent;
const KIND_LABEL = { allowance: 'allowance', deduction: 'deduction', employer_contribution: 'employer contribution' } as const;

async function findOr404(id: number) {
  const row = await repo.findById(id);
  if (!row) throw AppError.notFound('This allowance or deduction no longer exists. Reload the list to see the current ones.');
  return row;
}

/** The body, checked; the name must be free within its kind. */
async function parse(body: unknown, exceptId?: number) {
  const input = salaryComponentSchema.parse(body);
  if (await repo.nameTaken(input.kind, input.name, exceptId)) {
    throw AppError.conflict(`${input.kind === 'allowance' ? 'An' : 'A'} ${KIND_LABEL[input.kind]} named "${input.name}" already exists. Edit it, or use another name.`);
  }
  return input;
}

/** Payroll → Configuration → Allowances and Deductions: HR executive views, HR manager and Admin manage. */
export const salaryComponentService = {
  /** Lists the allowances and deductions (one tab at a time with `kind`). */
  list(access: ResolvedAccess, query: SalaryComponentQuery) {
    accessService.require(access, keys.view);
    return repo.list(query);
  },

  /** One component, with what uses it. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    const row = await findOr404(id);
    return { ...row, used_in: (await repo.usage(id)).filter((use) => use.count > 0) };
  },

  /** Adds a component; the name must be unique within its kind. */
  async create(actor: Actor, body: unknown): Promise<SalaryComponent> {
    accessService.require(actor.access, keys.create);
    const input = await parse(body);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'salary_component', 'create', id, { name: input.name, kind: input.kind });
    payrollChanged();
    return findOr404(id);
  },

  /** Edits a component. The type (allowance or deduction) can't change, because it decides where the row sits; later payslips use the new value, confirmed ones never change. */
  async update(actor: Actor, id: number, body: unknown): Promise<SalaryComponent> {
    accessService.require(actor.access, keys.edit);
    const current = await findOr404(id);
    const input = await parse({ ...(body as object), kind: (body as { kind?: string } | null)?.kind ?? current.kind }, id);
    if (input.kind !== current.kind) {
      throw invalid({ kind: "The type can't be changed after it is created. Add a new one instead." });
    }
    if (input.kind !== 'deduction' && (input.value !== current.value || input.calc_type !== current.calc_type)) {
      // A bigger allowance or employer contribution can leave less than nothing for the Special Allowance of a contract that already uses it.
      for (const structureId of await structureRepo.idsWithComponent(id)) {
        const structure = await structureRepo.findById(structureId);
        if (!structure || structure.pay_type !== 'monthly') continue;
        const lines = (await structureRepo.lines([structureId])).map((line) => (line.component_id === id ? { ...line, calc_type: input.calc_type, value: input.value } : line));
        const unfit = await contractsThatNoLongerFit(structure, lines);
        if (unfit) throw unprocessable('value', unfit);
      }
    }
    await repo.update(id, input);
    await audit(actor, 'salary_component', 'update', id, { name: input.name });
    payrollChanged();
    return findOr404(id);
  },

  /** Archives or restores: an archived one can't be added to new structures, existing ones keep working. */
  async setActive(actor: Actor, id: number, isActive: boolean): Promise<SalaryComponent> {
    accessService.require(actor.access, keys.edit);
    const row = await findOr404(id);
    if (row.is_active !== isActive) {
      await repo.setActive(id, isActive);
      await audit(actor, 'salary_component', isActive ? 'restore' : 'archive', id, { name: row.name });
      payrollChanged();
    }
    return findOr404(id);
  },

  /** Deletes a component; refused (409, naming what uses it) when a salary structure still has it. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const row = await findOr404(id);
    const usage = (await repo.usage(id)).filter((use) => use.count > 0);
    if (usage.length) {
      const used = usage.map((use) => `${use.count} ${use.label}`).join(' and ');
      throw AppError.conflict(`"${row.name}" is already in use (${used}), so it can't be deleted. Archive it instead: it stays where it is, but can't be added to new structures.`);
    }
    await repo.remove(id);
    await audit(actor, 'salary_component', 'delete', id, { name: row.name });
    payrollChanged();
    return { id };
  },
};
