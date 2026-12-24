import { computeYearly } from './payroll.ctc.js';
import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { contractRepository } from '../../repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import { salaryStructureRepository } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { toCsv } from '../../utils/csv.js';
import { isEnded, lockedMessage, statusLabel, transitionProblem } from '../../constants/contract.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';
import type { ContractListItem, ContractPlacement, EmployeeContractDefaults } from '../../types/payroll/payroll.contract.types.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Paged } from '../../types/employee/employee.employees.types.js';

const LABEL: Record<string, string> = {
  draft: 'Draft', active: 'Active', expired: 'Expired', terminated: 'Terminated',
  monthly: 'Monthly', hourly: 'Hourly',
};
const EXPORT: [string, (contractListItem: ContractListItem) => unknown][] = [
  ['Contract', (contractListItem) => contractListItem.contract_name], ['Employee', (contractListItem) => contractListItem.employee_name], ['Badge ID', (contractListItem) => contractListItem.employee_badge_id],
  ['Start Date', (contractListItem) => contractListItem.contract_start_date], ['End Date', (contractListItem) => contractListItem.contract_end_date], ['Wage Type', (contractListItem) => LABEL[contractListItem.wage_type]],
  ['Annual Basic', (contractListItem) => contractListItem.annual_basic], ['Monthly Basic / Hourly Wage', (contractListItem) => contractListItem.wage],
  ['Salary Structure', (contractListItem) => contractListItem.salary_structure], ['Status', (contractListItem) => LABEL[contractListItem.contract_status]],
];

const NOT_FOUND = 'Contract not found';

const overlapMessage = (clash: { contract_name: string; contract_status: string; contract_start_date: string; contract_end_date: string | null }) =>
  `This period shares a month with "${clash.contract_name}" (${statusLabel(clash.contract_status)}, ${clash.contract_start_date} to ${clash.contract_end_date ?? 'no end date'}). A month is paid from one contract only, so start this one in a later month than the other ends, or end that contract first.`;

/**
 * Contracts are sensitive: the permission's scope must reach the contract's employee, and nobody makes or changes
 * their own contract, whatever their role (separation of duties).
 */
async function guard(access: ResolvedAccess, key: string, employeeIds: number[], write: boolean) {
  await accessService.requireReach(access, key, employeeIds);
  if (write && employeeIds.some((id) => accessService.isSelf(access, id))) {
    throw AppError.forbidden(`You can't make or change your own contract. Ask ${accessService.whoLooksAfter(access)} to do it`);
  }
  // The HR ladder: an HR executive looks after employees and managers, the HR manager also after HR executives, the Super Admin after everyone.
  if (write) await accessService.assertMayActOn(access, employeeIds, 'change the contract of');
}

/** What the viewer may do with a contract: edit (not an ended one) and delete, each with its permission and the HR ladder. */
function canOf(access: ResolvedAccess, row: { employee_id: number; contract_status: string }) {
  const acts = accessService.mayActOn(access, row.employee_id) && !accessService.isSelf(access, row.employee_id);
  return { edit: accessService.can(access, PERMISSION_KEYS.contract.edit) && acts && !isEnded(row.contract_status), delete: accessService.can(access, PERMISSION_KEYS.contract.delete) && acts };
}

/** Contract ids → their employees (404 when none exist). */
async function employeesOf(ids: number[]) {
  const employeeIds = await contractRepository.employeeIds(ids);
  if (!employeeIds.length) throw AppError.notFound(NOT_FOUND);
  return employeeIds;
}

/** Payroll → Contracts: an employee's wage terms and their optional signed document. */
export const contractService = {
  /** Lists contracts within the viewer's scope, filtered and paged. */
  async list(access: ResolvedAccess, queryBuilder: ContractListQuery): Promise<Paged<ContractListItem>> {
    const { rows, total } = await contractRepository.list(queryBuilder, accessService.require(access, PERMISSION_KEYS.contract.view));
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => ({ ...row, can: canOf(access, row) })), total, page: queryBuilder.page, per_page: queryBuilder.per_page };
  },

  /** The matching contract ids only, for bulk-selection UI. */
  listIds: (access: ResolvedAccess, queryBuilder: Partial<ContractListQuery>) => contractRepository.listIds(queryBuilder, accessService.require(access, PERMISSION_KEYS.contract.view)),

  /** The whole (unpaged) filtered, or explicitly chosen, contracts as CSV rows. */
  async exportCsv(access: ResolvedAccess, queryBuilder: Partial<ContractListQuery>, ids?: number[]) {
    return toCsv(EXPORT, await contractRepository.exportRows(queryBuilder, accessService.require(access, PERMISSION_KEYS.contract.export), ids));
  },

  /** Inline status change from the list. An ended contract needs its end date, and one that counts for pay can't overlap another. */
  async setStatus(access: ResolvedAccess, id: number, status: string) {
    await guard(access, PERMISSION_KEYS.contract.edit, await employeesOf([id]), true);
    const contract = await this.load(id);
    this.assertNotEnded(contract);
    const problem = transitionProblem(contract.contract_status, status, await contractRepository.hasPayslips(id));
    if (problem) throw AppError.unprocessable('Please correct the highlighted fields', { contract_status: problem });
    if ((status === 'expired' || status === 'terminated') && !contract.contract_end_date) {
      throw AppError.unprocessable('Please correct the highlighted fields', { contract_end_date: 'Add the end date first (edit the contract): an expired or terminated contract has ended.' });
    }
    if (status === 'active') {
      const joining = await contractRepository.joiningDate(contract.employee_id);
      if (joining && contract.contract_start_date < joining) throw AppError.unprocessable('Please correct the highlighted fields', { contract_status: `It starts on ${contract.contract_start_date}, before the employee joined on ${joining}. Edit the start date first.` });
    }
    if (status !== 'draft') await this.checkOverlap(contract.employee_id, contract.contract_start_date, contract.contract_end_date, id);
    if (!(await contractRepository.setStatus(id, status))) throw AppError.notFound(NOT_FOUND);
    return this.load(id);
  },

  /** Payslips were made from this contract's months: moving its dates so they no longer cover one of those months would leave a payslip with no contract behind it. */
  async checkKeepsPayslips(id: number, input: Pick<ContractInput, 'contract_start_date' | 'contract_end_date'>) {
    const months = await contractRepository.payslipMonths(id);
    if (!months) return;
    const firstMonthEnd = `${months.first.slice(0, 8)}${new Date(Date.UTC(Number(months.first.slice(0, 4)), Number(months.first.slice(5, 7)), 0)).getUTCDate()}`;
    const errors: Record<string, string> = {};
    if (input.contract_start_date > firstMonthEnd) errors.contract_start_date = `Payslips were already made from this contract from ${months.first.slice(0, 7)}, so it must start in or before that month.`;
    if (input.contract_end_date && input.contract_end_date < months.last) errors.contract_end_date = `Payslips were already made from this contract up to ${months.last.slice(0, 7)}, so it must end in or after that month.`;
    if (Object.keys(errors).length) throw AppError.unprocessable('Please correct the highlighted fields', errors);
  },

  /** An ended contract (Expired or Terminated) is final: 409 with why and what to do instead. */
  assertNotEnded(contract: { contract_name: string; contract_status: string }) {
    if (isEnded(contract.contract_status)) throw AppError.conflict(lockedMessage(contract.contract_name, contract.contract_status));
  },

  /** Fetches a contract by id with no access check (used internally once the check has already run). */
  async load(id: number) {
    const row = await contractRepository.findById(id);
    if (!row) throw AppError.notFound(NOT_FOUND);
    return row;
  },

  /** One contract's detail, within the viewer's scope. */
  async get(access: ResolvedAccess, id: number) {
    const row = await this.load(id);
    await guard(access, PERMISSION_KEYS.contract.view, [row.employee_id], false);
    await accessService.preloadRanks([row.employee_id]);
    return { ...row, can: canOf(access, row) };
  },

  /** The one active/current contract for an employee, for other modules (e.g. payroll runs) to read. */
  async current(access: ResolvedAccess, employeeId: number) {
    await guard(access, PERMISSION_KEYS.contract.view, [employeeId], false);
    return { contract: await contractRepository.currentForEmployee(employeeId) };
  },

  /** What picking an employee fills into a new contract: only their work information. */
  async employeeDefaults(access: ResolvedAccess, employeeId: number): Promise<EmployeeContractDefaults> {
    const key = accessService.can(access, PERMISSION_KEYS.contract.create) ? PERMISSION_KEYS.contract.create : PERMISSION_KEYS.contract.edit;
    await guard(access, key, [employeeId], false);
    const defaults = await contractRepository.workDefaults(employeeId);
    if (!defaults) throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: 'Employee not found' });
    return defaults;
  },

  /** Creates a contract for an employee; refuses to let someone create their own. */
  async create(access: ResolvedAccess, input: ContractInput) {
    await guard(access, PERMISSION_KEYS.contract.create, [input.employee_id], true);
    await this.checkTerms(input);
    return this.load(await contractRepository.create({ ...input, ...await this.placementOf(input.employee_id) }));
  },

  /** Updates a contract, checking both its current and (if reassigned) its new employee; refuses to let someone change their own. */
  async update(access: ResolvedAccess, id: number, input: ContractInput) {
    await guard(access, PERMISSION_KEYS.contract.edit, [...await employeesOf([id]), input.employee_id], true);
    const current = await this.load(id);
    this.assertNotEnded(current);
    const problem = transitionProblem(current.contract_status, input.contract_status, await contractRepository.hasPayslips(id));
    if (problem) throw AppError.unprocessable('Please correct the highlighted fields', { contract_status: problem });
    await this.checkTerms(input, id, current.salary_structure_id ?? null);
    await this.checkKeepsPayslips(id, input);
    // The placement is the employee's: it is read again only when the contract is given to another employee.
    const placement = input.employee_id === current.employee_id ? {} : await this.placementOf(input.employee_id);
    if (!(await contractRepository.update(id, { ...input, ...placement }))) throw AppError.notFound(NOT_FOUND);
    return this.load(id);
  },

  /** Deletes one or many contracts and removes their stored documents from disk. */
  async remove(access: ResolvedAccess, ids: number[]) {
    await guard(access, PERMISSION_KEYS.contract.delete, await employeesOf(ids), true);
    const { deleted, documents } = await contractRepository.remove(ids);
    if (!deleted) throw AppError.notFound(NOT_FOUND);
    documents.forEach(removeUpload);
    return { deleted };
  },

  /** Attaches an uploaded document to a contract, replacing and removing any earlier one; discards the upload if the check fails. */
  async setDocument(access: ResolvedAccess, id: number, file: Express.Multer.File) {
    try {
      await guard(access, PERMISSION_KEYS.contract.edit, await employeesOf([id]), true);
      this.assertNotEnded(await this.load(id));
    } catch (err) {
      discardUpload(file);
      throw err;
    }
    const old = await contractRepository.getDocument(id);
    if (old === undefined) {
      discardUpload(file);
      throw AppError.notFound(NOT_FOUND);
    }
    const url = `/uploads/contracts/${path.basename(file.path)}`;
    await contractRepository.setDocument(id, url);
    removeUpload(old);
    return { contract_document: url };
  },

  /** Detaches and deletes a contract's stored document. */
  async removeDocument(access: ResolvedAccess, id: number) {
    await guard(access, PERMISSION_KEYS.contract.edit, await employeesOf([id]), true);
    this.assertNotEnded(await this.load(id));
    const old = await contractRepository.getDocument(id);
    if (old === undefined) throw AppError.notFound(NOT_FOUND);
    await contractRepository.setDocument(id, null);
    removeUpload(old);
    return { contract_document: null };
  },

  /**
   * Everything about a contract that needs the database, checked together so the person sees every problem at once: the employee and structure exist,
   * the job position follows the department (and the role the position), the contract doesn't start before the day the employee joined, and its months
   * don't overlap another contract of theirs that counts for pay (a payslip must find exactly one contract for a month).
   */
  async checkTerms(input: ContractInput, exceptId?: number, currentStructureId: number | null = null) {
    const errors: Record<string, string> = {};
    if (!(await employeeRepository.exists(input.employee_id))) errors.employee_id = 'Employee not found';
    else {
      const joining = await contractRepository.joiningDate(input.employee_id);
      // The first day of a contract is the day the employee joined or later: pay never starts before it.
      if (joining && input.contract_start_date < joining) errors.contract_start_date = `The contract can't start before the employee joined on ${joining}. Start it on ${joining} or later.`;
      // Every other contract of theirs counts, Draft included: two contracts for the same month would be one payslip with two answers.
      const clash = (await contractRepository.overlapping(input.employee_id, input.contract_start_date, input.contract_end_date, exceptId))[0];
      if (clash) errors.contract_start_date ||= overlapMessage(clash);
    }
    try { await this.checkStructure(input, currentStructureId); } catch (error) {
      if (error instanceof AppError && error.errors) Object.assign(errors, error.errors); else throw error;
    }
    if (!errors.salary_structure_id) {
      const payProblem = await this.payProblem(input);
      if (payProblem) errors.salary_structure_id = payProblem;
    }
    if (Object.keys(errors).length) throw AppError.unprocessable('Please correct the highlighted fields', errors);
  },

  /** The employee's own department, job position and role (a contract never has them typed in). The employee must have a department and a job position. */
  async placementOf(employeeId: number): Promise<ContractPlacement> {
    const work = await contractRepository.workDefaults(employeeId);
    if (!work?.department_id || !work.job_position_id) {
      throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: "This employee has no department or job position yet. Set them in the employee's work information first, then make the contract." });
    }
    return { department_id: work.department_id, job_position_id: work.job_position_id, job_role_id: work.job_role_id };
  },

  /** A Monthly contract whose structure takes more than the gross pay would have negative take-home: it is refused with the numbers. */
  async payProblem(input: Pick<ContractInput, 'wage_type' | 'annual_basic' | 'salary_structure_id'>): Promise<string | null> {
    if (input.wage_type !== 'monthly' || !input.salary_structure_id || !input.annual_basic) return null;
    const components = await salaryStructureRepository.lines([input.salary_structure_id]);
    return computeYearly({ monthlyBasic: input.annual_basic / 12, components, months: null, employerContributions: false, rates: { employerPfPercent: 0, gratuityPercent: 0 } }).problem;
  },

  /** For a status change: this period must not overlap another contract of the employee that counts for pay. */
  async checkOverlap(employeeId: number, start: string, end: string | null, exceptId: number) {
    const clash = (await contractRepository.overlapping(employeeId, start, end, exceptId))[0];
    if (clash) throw AppError.unprocessable('Please correct the highlighted fields', { contract_status: overlapMessage(clash) });
  },

  /** The structure a contract names must exist, still be offered (a contract that already has an inactive one may keep it) and match the wage type: a Monthly contract uses a monthly structure, an Hourly one an hourly structure. */
  async checkStructure(input: Pick<ContractInput, 'salary_structure_id' | 'wage_type'>, currentId: number | null) {
    const structureId = input.salary_structure_id;
    if (!structureId) return;
    const fail = (message: string) => AppError.unprocessable('Please correct the highlighted fields', { salary_structure_id: message });
    const structure = await salaryStructureRepository.findById(structureId);
    if (!structure) throw fail('This salary structure no longer exists. Reload the list and choose again.');
    if (!structure.is_active && structureId !== currentId) throw fail(`"${structure.name}" is inactive. Choose an active structure.`);
    if (structure.pay_type !== input.wage_type) throw fail(`"${structure.name}" is a ${structure.pay_type} structure. Choose a ${input.wage_type} one.`);
  },
};
