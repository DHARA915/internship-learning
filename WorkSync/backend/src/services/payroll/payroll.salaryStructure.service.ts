import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { salaryStructureRepository as repo } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { salaryStructureSchema, type SalaryStructureInput, type SalaryStructureQuery } from '../../validators/payroll/payroll.salaryStructure.validator.js';
import type { SalaryStructure, SalaryStructureDetail, SalaryStructureListItem } from '../../types/payroll/payroll.salaryStructure.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, payrollChanged } from './payroll.shared.js';
import { computeYearly, contractMonths, type YearlyCtc } from './payroll.ctc.js';
import { payrollSettingRepository } from '../../repositories/payroll/payroll.setting.repository.js';
import { z } from 'zod';

const keys = PERMISSION_KEYS.salaryStructure;

/** The yearly CTC as the API sends it (snake_case like every other response). `annual_ctc` is the annualised CTC (monthly CTC × 12). */
export const ctcBody = (ctc: YearlyCtc) => ({
  basic: ctc.basic, allowances: ctc.allowances, deductions: ctc.deductions, gross: ctc.gross, net: ctc.net, lines: ctc.lines,
  employer_lines: ctc.employerLines, employer_total: ctc.employerTotal, monthly_ctc: ctc.monthlyCtc, annual_ctc: ctc.annualisedCtc,
  contract_total: ctc.contractTotal, contract_months: ctc.months, problem: ctc.problem, warning: ctc.warning,
});

const previewSchema = z.object({
  annual_basic: z.coerce.number({ error: 'Enter the annual basic salary' }).positive('Enter the annual basic salary').max(99_999_999_999, 'The annual basic salary is too large'),
  structure_id: z.coerce.number().int().positive().nullish().transform((id) => id ?? null),
  component_ids: z.array(z.coerce.number().int().positive()).max(50).default([]),
  /** The contract's flag: count the company's PF and gratuity in the CTC. */
  employer_contributions: z.boolean().default(false),
  /** The contract's dates: the months between them give the contract total (no end date: no total). */
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().transform((date) => date ?? null),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish().transform((date) => date ?? null),
});

async function findOr404(id: number): Promise<SalaryStructure> {
  const row = await repo.findById(id);
  if (!row) throw AppError.notFound('This salary structure no longer exists. Reload the list to see the current ones.');
  return row;
}

/** The body, checked: the name is free and every chosen component exists and is still offered (an archived one the structure already has stays allowed). */
async function parse(body: unknown, exceptId?: number): Promise<SalaryStructureInput> {
  const input = salaryStructureSchema.parse(body);
  if (await repo.nameTaken(input.name, exceptId)) {
    throw AppError.conflict(`A salary structure named "${input.name}" already exists. Edit it, or use another name.`);
  }
  const choices = await repo.componentsByIds(input.component_ids);
  const kept = new Set(exceptId ? await repo.componentIdsOf(exceptId) : []);
  const missing = input.component_ids.filter((id) => !choices.some((choice) => choice.id === id));
  const archived = choices.filter((choice) => !choice.is_active && !kept.has(choice.id));
  if (missing.length) throw invalid({ component_ids: 'An allowance or deduction you chose no longer exists. Reload the list and choose again.' });
  if (archived.length) throw invalid({ component_ids: `${archived.map((choice) => `"${choice.name}"`).join(', ')} ${archived.length === 1 ? 'is' : 'are'} archived. Choose active ones.` });
  if (exceptId) {
    const other = input.pay_type === 'monthly' ? 'hourly' : 'monthly';
    const blocking = await repo.contractsOfType(exceptId, other);
    if (blocking) throw invalid({ pay_type: `${blocking} ${other} ${blocking === 1 ? 'contract uses' : 'contracts use'} this structure, so its pay type can't change. Create another structure instead.` });
  }
  return input;
}

/** One structure with its components, without a permission check: the callers have already checked the key that let them in. */
async function detailOf(id: number): Promise<SalaryStructureDetail> {
  const structure = await findOr404(id);
  return { ...structure, lines: await repo.lines([id]), used_in: (await repo.usage(id)).filter((use) => use.count > 0) };
}

/** Payroll → Configuration → Salary Structures: HR executive views, HR manager and Admin manage. A structure only says which components apply; the payslip works the amounts out from each contract's basic. */
export const salaryStructureService = {
  /** Lists the structures with how many allowances and deductions each has. */
  async list(access: ResolvedAccess, query: SalaryStructureQuery): Promise<SalaryStructureListItem[]> {
    accessService.require(access, keys.view);
    const structures = await repo.list(query);
    const lines = await repo.lines(structures.map((structure) => structure.id));
    const contractCounts = await repo.contractCounts(structures.map((structure) => structure.id));
    return structures.map((structure) => {
      const own = lines.filter((line) => line.structure_id === structure.id);
      return {
        ...structure, contract_count: contractCounts.get(structure.id) ?? 0, component_count: own.length,
        allowance_count: own.filter((line) => line.kind === 'allowance').length, deduction_count: own.filter((line) => line.kind === 'deduction').length,
      };
    });
  },

  /** The choices for a contract's Salary Structure select. Anyone who may view structures or create / edit contracts can read them, so a contract editor needs no Configuration access. */
  async options(access: ResolvedAccess) {
    const allowed = [keys.view, PERMISSION_KEYS.contract.create, PERMISSION_KEYS.contract.edit].some((key) => accessService.can(access, key));
    if (!allowed) throw AppError.forbidden();
    return repo.options();
  },

  /** The live breakup under a contract or structure form: a yearly basic with a saved structure's allowances and deductions, or with chosen components that are not saved yet. */
  async preview(access: ResolvedAccess, body: unknown) {
    const allowed = [keys.view, PERMISSION_KEYS.contract.create, PERMISSION_KEYS.contract.edit].some((key) => accessService.can(access, key));
    if (!allowed) throw AppError.forbidden();
    const input = previewSchema.parse(body);
    const settings = await payrollSettingRepository.get();
    const components = input.structure_id ? await repo.lines([(await findOr404(input.structure_id)).id]) : await repo.componentsByIds(input.component_ids);
    return ctcBody(computeYearly({
      monthlyBasic: input.annual_basic / 12, components, employerContributions: input.employer_contributions,
      months: input.start_date ? contractMonths(input.start_date, input.end_date) : null,
      rates: { employerPfPercent: settings.employer_pf_percent, gratuityPercent: settings.gratuity_percent },
    }));
  },

  /** One structure with its components and what uses it. */
  async get(access: ResolvedAccess, id: number): Promise<SalaryStructureDetail> {
    accessService.require(access, keys.view);
    return detailOf(id);
  },

  /** Adds a structure with its components in one go. */
  async create(actor: Actor, body: unknown): Promise<SalaryStructureDetail> {
    accessService.require(actor.access, keys.create);
    const input = await parse(body);
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'salary_structure', 'create', id, { name: input.name, components: input.component_ids.length });
    payrollChanged();
    return detailOf(id);
  },

  /** Edits the details and replaces the component set. Payslips made afterwards use the new set; confirmed ones never change. */
  async update(actor: Actor, id: number, body: unknown): Promise<SalaryStructureDetail> {
    accessService.require(actor.access, keys.edit);
    const current = await findOr404(id);
    const input = await parse(body, id);
    await repo.update(id, input);
    await audit(actor, 'salary_structure', 'update', id, { name: input.name, components: input.component_ids.length });
    if (current.is_active !== input.is_active) await audit(actor, 'salary_structure', input.is_active ? 'restore' : 'archive', id, { name: input.name });
    payrollChanged();
    return detailOf(id);
  },

  /** Makes a structure inactive or active again: an inactive one can't be chosen for new contracts, existing contracts keep it and their payslips keep using it. */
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
      throw AppError.conflict(`"${row.name}" is already in use (${used}), so it can't be deleted. Make it inactive instead: it stays on those contracts but can't be chosen for new ones.`);
    }
    await repo.remove(id);
    await audit(actor, 'salary_structure', 'delete', id, { name: row.name });
    payrollChanged();
    return { id };
  },
};
