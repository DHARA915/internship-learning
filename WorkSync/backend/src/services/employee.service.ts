import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../utils/AppError.js';
import { UPLOAD_ROOT } from '../config/uploads.js';
import { employeeRepository } from '../repositories/employee.repository.js';
import type { EmployeeListQuery, Paged, EmployeeListItem } from '../types/employee.types.js';
import type { EmployeeInput } from '../validators/employee.validator.js';

const EXPORT_COLUMNS: [string, keyof EmployeeListItem][] = [
  ['Badge ID', 'badge_id'], ['Employee', 'full_name'], ['Email', 'email'], ['Phone', 'phone'], ['Job Position', 'job_position'],
  ['Department', 'department'], ['Shift', 'shift'], ['Work Type', 'work_type'], ['Employee Type', 'employee_type'],
  ['Job Role', 'job_role'], ['Reporting Manager', 'reporting_manager'], ['Company', 'company'], ['Date of Joining', 'date_joining'],
  ['Active', 'is_active'],
];

/** '/uploads/employees/x.jpg' → absolute path inside UPLOAD_ROOT (never outside it). */
const removeUpload = (url: string | null | undefined) => {
  if (!url?.startsWith('/uploads/')) return;
  const file = path.resolve(UPLOAD_ROOT, url.slice('/uploads/'.length));
  if (file.startsWith(UPLOAD_ROOT + path.sep)) fs.rm(file, { force: true }, () => {});
};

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

  nextBadgeId: () => employeeRepository.nextBadgeId(),

  /** Creates an employee; an empty Badge ID gets the next EMP#### (retries once if two saves race). */
  async create(input: EmployeeInput) {
    await this.checkManager(null, input.work.reporting_manager_id);
    const auto = !input.personal.badge_id;
    for (let attempt = 0; ; attempt++) {
      const personal = auto ? { ...input.personal, badge_id: await employeeRepository.nextBadgeId() } : input.personal;
      try {
        const id = await employeeRepository.create({ ...input, personal });
        return this.get(id);
      } catch (err) {
        const e = err as { code?: string; constraint?: string };
        if (auto && attempt === 0 && e.code === '23505' && e.constraint === 'employees_badge_id_unique') continue;
        throw err;
      }
    }
  },

  async update(id: number, input: EmployeeInput) {
    if (!(await employeeRepository.exists(id))) throw AppError.notFound('Employee not found');
    if (!input.personal.badge_id) throw AppError.unprocessable('Please correct the highlighted fields', { 'personal.badge_id': 'This field is required' });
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
    const { deleted, photos } = await employeeRepository.remove(ids);
    if (!deleted) throw AppError.notFound('Employee not found');
    photos.forEach(removeUpload);
    return { deleted };
  },

  /** Saves an uploaded photo (already validated by the upload middleware) and deletes the old file. */
  async setPhoto(id: number, file: Express.Multer.File) {
    const old = await employeeRepository.getPhoto(id);
    if (old === undefined) {
      fs.rm(file.path, { force: true }, () => {});
      throw AppError.notFound('Employee not found');
    }
    const url = `/uploads/employees/${path.basename(file.path)}`;
    await employeeRepository.setPhoto(id, url);
    removeUpload(old);
    return { photo_url: url };
  },

  async removePhoto(id: number) {
    const old = await employeeRepository.getPhoto(id);
    if (old === undefined) throw AppError.notFound('Employee not found');
    await employeeRepository.setPhoto(id, null);
    removeUpload(old);
    return { photo_url: null };
  },

  async exportCsv(q: Partial<EmployeeListQuery>, ids?: number[]) {
    const rows = await employeeRepository.exportRows(q, ids);
    const lines = [EXPORT_COLUMNS.map((c) => c[0]).join(','), ...rows.map((r) => EXPORT_COLUMNS.map((c) => csvCell(r[c[1]])).join(','))];
    return '﻿' + lines.join('\r\n');
  },
};
