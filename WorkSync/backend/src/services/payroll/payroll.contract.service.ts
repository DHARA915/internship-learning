import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload } from '../../utils/removeUpload.js';
import { contractRepository } from '../../repositories/payroll/payroll.contract.repository.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import { toCsv } from '../../utils/csv.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';
import type { ContractListItem } from '../../types/payroll/payroll.contract.types.js';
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

export const contractService = {
  async list(q: ContractListQuery): Promise<Paged<ContractListItem>> {
    const { rows, total } = await contractRepository.list(q);
    return { data: rows, total, page: q.page, per_page: q.per_page };
  },

  listIds: (q: Partial<ContractListQuery>) => contractRepository.listIds(q),

  async exportCsv(q: Partial<ContractListQuery>, ids?: number[]) {
    return toCsv(EXPORT, await contractRepository.exportRows(q, ids));
  },

  /** Inline status change from the list. */
  async setStatus(id: number, status: string) {
    if (!(await contractRepository.setStatus(id, status))) throw AppError.notFound(NOT_FOUND);
    return this.get(id);
  },

  async get(id: number) {
    const row = await contractRepository.findById(id);
    if (!row) throw AppError.notFound(NOT_FOUND);
    return row;
  },

  async current(employeeId: number) {
    return { contract: await contractRepository.currentForEmployee(employeeId) };
  },

  async create(input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    return this.get(await contractRepository.create(input));
  },

  async update(id: number, input: ContractInput) {
    await this.checkEmployee(input.employee_id);
    if (!(await contractRepository.update(id, input))) throw AppError.notFound(NOT_FOUND);
    return this.get(id);
  },

  async remove(ids: number[]) {
    const { deleted, documents } = await contractRepository.remove(ids);
    if (!deleted) throw AppError.notFound(NOT_FOUND);
    documents.forEach(removeUpload);
    return { deleted };
  },

  async setDocument(id: number, file: Express.Multer.File) {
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

  async removeDocument(id: number) {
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
