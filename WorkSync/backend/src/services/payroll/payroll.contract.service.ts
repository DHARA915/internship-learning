import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { contractRepository } from '../../repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import { salaryStructureRepository } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { toCsv } from '../../utils/csv.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';
import type { ContractListItem } from '../../types/payroll/payroll.contract.types.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Paged } from '../../types/employee/employee.employees.types.js';

const LABEL: Record<string, string> = {
  draft: 'Draft', active: 'Active', expired: 'Expired', terminated: 'Terminated',
  daily: 'Daily', monthly: 'Monthly', hourly: 'Hourly', weekly: 'Weekly', semi_monthly: 'Semi-Monthly',
};
const EXPORT: [string, (contractListItem: ContractListItem) => unknown][] = [
  ['Contract', (contractListItem) => contractListItem.contract_name], ['Employee', (contractListItem) => contractListItem.employee_name], ['Badge ID', (contractListItem) => contractListItem.employee_badge_id],
  ['Start Date', (contractListItem) => contractListItem.contract_start_date], ['End Date', (contractListItem) => contractListItem.contract_end_date], ['Wage Type', (contractListItem) => LABEL[contractListItem.wage_type]],
  ['Pay Frequency', (contractListItem) => LABEL[contractListItem.pay_frequency]], ['Contract Wage', (contractListItem) => contractListItem.wage], ['Filing Status', (contractListItem) => contractListItem.filing_status],
  ['Salary Structure', (contractListItem) => contractListItem.salary_structure], ['Status', (contractListItem) => LABEL[contractListItem.contract_status]],
];

const NOT_FOUND = 'Contract not found';

/**
 * Contracts are sensitive: the permission's scope must reach the contract's employee, and nobody changes
 * their own contract (separation of duties; Super Admin aside).
 */
async function guard(access: ResolvedAccess, key: string, employeeIds: number[], write: boolean) {
  await accessService.requireReach(access, key, employeeIds);
  if (write && !access.all && employeeIds.some((id) => accessService.isSelf(access, id))) {
    throw AppError.forbidden("You can't change your own contract");
  }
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
    return { data: rows, total, page: queryBuilder.page, per_page: queryBuilder.per_page };
  },

  /** The matching contract ids only, for bulk-selection UI. */
  listIds: (access: ResolvedAccess, queryBuilder: Partial<ContractListQuery>) => contractRepository.listIds(queryBuilder, accessService.require(access, PERMISSION_KEYS.contract.view)),

  /** The whole (unpaged) filtered, or explicitly chosen, contracts as CSV rows. */
  async exportCsv(access: ResolvedAccess, queryBuilder: Partial<ContractListQuery>, ids?: number[]) {
    return toCsv(EXPORT, await contractRepository.exportRows(queryBuilder, accessService.require(access, PERMISSION_KEYS.contract.export), ids));
  },

  /** Inline status change from the list. */
  async setStatus(access: ResolvedAccess, id: number, status: string) {
    await guard(access, PERMISSION_KEYS.contract.edit, await employeesOf([id]), true);
    if (!(await contractRepository.setStatus(id, status))) throw AppError.notFound(NOT_FOUND);
    return this.load(id);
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
    return row;
  },

  /** The one active/current contract for an employee, for other modules (e.g. payroll runs) to read. */
  async current(access: ResolvedAccess, employeeId: number) {
    await guard(access, PERMISSION_KEYS.contract.view, [employeeId], false);
    return { contract: await contractRepository.currentForEmployee(employeeId) };
  },

  /** Creates a contract for an employee; refuses to let someone create their own. */
  async create(access: ResolvedAccess, input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    await this.checkStructure(input.salary_structure_id, null);
    await guard(access, PERMISSION_KEYS.contract.create, [input.employee_id], true);
    return this.load(await contractRepository.create(input));
  },

  /** Updates a contract, checking both its current and (if reassigned) its new employee; refuses to let someone change their own. */
  async update(access: ResolvedAccess, id: number, input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    await this.checkStructure(input.salary_structure_id, (await this.load(id)).salary_structure_id ?? null);
    await guard(access, PERMISSION_KEYS.contract.edit, [...await employeesOf([id]), input.employee_id], true);
    if (!(await contractRepository.update(id, input))) throw AppError.notFound(NOT_FOUND);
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
    const old = await contractRepository.getDocument(id);
    if (old === undefined) throw AppError.notFound(NOT_FOUND);
    await contractRepository.setDocument(id, null);
    removeUpload(old);
    return { contract_document: null };
  },

  /** Confirms the employee a contract names still exists before writing. */
  async checkEmployee(id: number) {
    if (!(await employeeRepository.exists(id))) throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: 'Employee not found' });
  },

  /** The structure a contract names must exist and still be offered (a contract that already has an inactive one may keep it). */
  async checkStructure(structureId: number | null | undefined, currentId: number | null) {
    if (!structureId) return;
    const structure = await salaryStructureRepository.findById(structureId);
    if (!structure) throw AppError.unprocessable('Please correct the highlighted fields', { salary_structure_id: 'This salary structure no longer exists. Reload the list and choose again.' });
    if (!structure.is_active && structureId !== currentId) {
      throw AppError.unprocessable('Please correct the highlighted fields', { salary_structure_id: `"${structure.name}" is inactive. Choose an active structure.` });
    }
  },
};
