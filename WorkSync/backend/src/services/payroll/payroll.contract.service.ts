import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload } from '../../utils/removeUpload.js';
import { contractRepository } from '../../repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import { toCsv } from '../../utils/csv.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';
import type { ContractListItem } from '../../types/payroll/payroll.contract.types.js';
import { P } from '../../constants/permissions.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Paged } from '../../types/employee/employee.employees.types.js';

const LABEL: Record<string, string> = {
  draft: 'Draft', active: 'Active', expired: 'Expired', terminated: 'Terminated',
  daily: 'Daily', monthly: 'Monthly', hourly: 'Hourly', weekly: 'Weekly', semi_monthly: 'Semi-Monthly',
};
const EXPORT: [string, (r: ContractListItem) => unknown][] = [
  ['Contract', (r) => r.contract_name], ['Employee', (r) => r.employee_name], ['Badge ID', (r) => r.employee_badge_id],
  ['Start Date', (r) => r.contract_start_date], ['End Date', (r) => r.contract_end_date], ['Wage Type', (r) => LABEL[r.wage_type]],
  ['Pay Frequency', (r) => LABEL[r.pay_frequency]], ['Contract Wage', (r) => r.wage], ['Filing Status', (r) => r.filing_status],
  ['Salary Structure', (r) => r.salary_structure], ['Status', (r) => LABEL[r.contract_status]],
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

export const contractService = {
  async list(access: ResolvedAccess, q: ContractListQuery): Promise<Paged<ContractListItem>> {
    const { rows, total } = await contractRepository.list(q, accessService.require(access, P.contract.view));
    return { data: rows, total, page: q.page, per_page: q.per_page };
  },

  listIds: (access: ResolvedAccess, q: Partial<ContractListQuery>) => contractRepository.listIds(q, accessService.require(access, P.contract.view)),

  async exportCsv(access: ResolvedAccess, q: Partial<ContractListQuery>, ids?: number[]) {
    return toCsv(EXPORT, await contractRepository.exportRows(q, accessService.require(access, P.contract.export), ids));
  },

  /** Inline status change from the list. */
  async setStatus(access: ResolvedAccess, id: number, status: string) {
    await guard(access, P.contract.edit, await employeesOf([id]), true);
    if (!(await contractRepository.setStatus(id, status))) throw AppError.notFound(NOT_FOUND);
    return this.load(id);
  },

  async load(id: number) {
    const row = await contractRepository.findById(id);
    if (!row) throw AppError.notFound(NOT_FOUND);
    return row;
  },

  async get(access: ResolvedAccess, id: number) {
    const row = await this.load(id);
    await guard(access, P.contract.view, [row.employee_id], false);
    return row;
  },

  async current(access: ResolvedAccess, employeeId: number) {
    await guard(access, P.contract.view, [employeeId], false);
    return { contract: await contractRepository.currentForEmployee(employeeId) };
  },

  async create(access: ResolvedAccess, input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    await guard(access, P.contract.create, [input.employee_id], true);
    return this.load(await contractRepository.create(input));
  },

  async update(access: ResolvedAccess, id: number, input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    await guard(access, P.contract.edit, [...await employeesOf([id]), input.employee_id], true);
    if (!(await contractRepository.update(id, input))) throw AppError.notFound(NOT_FOUND);
    return this.load(id);
  },

  async remove(access: ResolvedAccess, ids: number[]) {
    await guard(access, P.contract.delete, await employeesOf(ids), true);
    const { deleted, documents } = await contractRepository.remove(ids);
    if (!deleted) throw AppError.notFound(NOT_FOUND);
    documents.forEach(removeUpload);
    return { deleted };
  },

  async setDocument(access: ResolvedAccess, id: number, file: Express.Multer.File) {
    try {
      await guard(access, P.contract.edit, await employeesOf([id]), true);
    } catch (err) {
      fs.rm(file.path, { force: true }, () => {});
      throw err;
    }
    const old = await contractRepository.getDocument(id);
    if (old === undefined) {
      fs.rm(file.path, { force: true }, () => {});
      throw AppError.notFound(NOT_FOUND);
    }
    const url = `/uploads/contracts/${path.basename(file.path)}`;
    await contractRepository.setDocument(id, url);
    removeUpload(old);
    return { contract_document: url };
  },

  async removeDocument(access: ResolvedAccess, id: number) {
    await guard(access, P.contract.edit, await employeesOf([id]), true);
    const old = await contractRepository.getDocument(id);
    if (old === undefined) throw AppError.notFound(NOT_FOUND);
    await contractRepository.setDocument(id, null);
    removeUpload(old);
    return { contract_document: null };
  },

  async checkEmployee(id: number) {
    if (!(await employeeRepository.exists(id))) throw AppError.unprocessable('Please correct the highlighted fields', { employee_id: 'Employee not found' });
  },
};
