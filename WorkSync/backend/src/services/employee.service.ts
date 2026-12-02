import { AppError } from '../utils/AppError.js';
import { employeeRepository } from '../repositories/employee.repository.js';
import type { EmployeeListQuery, Paged, EmployeeListItem } from '../types/employee.types.js';
import type { EmployeeInput } from '../validators/employee.validator.js';

const EXPORT_COLUMNS: [string, keyof EmployeeListItem][] = [
  ['Badge ID', 'badge_id'], ['Employee', 'full_name'], ['Email', 'email'], ['Phone', 'phone'], ['Job Position', 'job_position'],
  ['Department', 'department'], ['Shift', 'shift'], ['Work Type', 'work_type'], ['Employee Type', 'employee_type'],
  ['Job Role', 'job_role'], ['Reporting Manager', 'reporting_manager'], ['Company', 'company'], ['Date of Joining', 'date_joining'],
  ['Active', 'is_active'],
];

const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=@\t\r]/.test(s) || /^[+-](?![\d\s()-]+$)/.test(s)) s = `'${s}`; // block spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Employee business rules. */
export const employeeService = {
  async list(q: EmployeeListQuery): Promise<Paged<EmployeeListItem>> {
    const { rows, total } = await employeeRepository.list(q);
    return { data: rows, total, page: q.page, per_page: q.per_page };
  },

  listIds: (q: Partial<EmployeeListQuery>) => employeeRepository.listIds(q),

  async get(id: number) {
    const found = await employeeRepository.findById(id);
    if (!found) throw AppError.notFound('Employee not found');
    return found;
  },

  async create(input: EmployeeInput) {
    await this.checkManager(null, input.work.reporting_manager_id);
    const id = await employeeRepository.create(input);
    return this.get(id);
  },

  async update(id: number, input: EmployeeInput) {
    if (!(await employeeRepository.exists(id))) throw AppError.notFound('Employee not found');
    await this.checkManager(id, input.work.reporting_manager_id);
    await employeeRepository.update(id, input);
    return this.get(id);
  },

  /** A reporting manager must exist and must not be the employee themselves. */
  async checkManager(id: number | null, managerId: number | null | undefined) {
    if (!managerId) return;
    if (id && managerId === id) {
      throw AppError.unprocessable('An employee cannot report to themselves', { 'work.reporting_manager_id': 'Cannot be the same employee' });
    }
    if (!(await employeeRepository.exists(managerId))) {
      throw AppError.unprocessable('Reporting manager not found', { 'work.reporting_manager_id': 'Selected manager no longer exists' });
    }
  },

  async setActive(ids: number[], isActive: boolean) {
    return { updated: await employeeRepository.setActive(ids, isActive) };
  },

  async remove(ids: number[]) {
    const deleted = await employeeRepository.remove(ids);
    if (!deleted) throw AppError.notFound('Employee not found');
    return { deleted };
  },

  async exportCsv(q: Partial<EmployeeListQuery>, ids?: number[]) {
    const rows = await employeeRepository.exportRows(q, ids);
    const lines = [EXPORT_COLUMNS.map((c) => c[0]).join(','), ...rows.map((r) => EXPORT_COLUMNS.map((c) => csvCell(r[c[1]])).join(','))];
    return '﻿' + lines.join('\r\n');
  },
};
