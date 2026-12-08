import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { csvCell } from '../../utils/csv.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import type { EmployeeListQuery, Paged, EmployeeListItem } from '../../types/employee/employee.employees.types.js';
import type { EmployeeInput } from '../../validators/employee/employee.employees.validator.js';
import type { Actor } from '../../types/employee/employee.profile.types.js';
import { employeeProfileService } from './employee.profile.service.js';
import { P, type FieldAccess, type FieldGroup } from '../../constants/permissions.js';
import { accessService } from '../access/access.service.js';
import { rotationAssignRepository as rotationRepo } from '../../repositories/employee/employee.rotationAssign.repository.js';
import { rotationBlockMessage } from './employee.rotationAssign.service.js';
import { accountRepository } from '../../repositories/access/access.account.repository.js';
import { PERSONAL_GROUP } from '../../repositories/employee/employee.employees.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

type Found = NonNullable<Awaited<ReturnType<typeof employeeRepository.findById>>>;

/** Hides field groups the viewer may not see; tells the client what it may view or edit. */
export function filterFields(found: Found, fields: Record<FieldGroup, FieldAccess>) {
  const employee = { ...found.employee };
  if (fields.personal === 'hidden') for (const k of PERSONAL_GROUP) employee[k] = null;
  const restricted = (Object.keys(fields) as FieldGroup[]).filter((fieldGroup) => fields[fieldGroup] === 'hidden');
  return { ...found, employee, bank: fields.sensitive === 'hidden' ? null : found.bank, field_access: fields, restricted };
}

const EXPORT_COLUMNS: [string, keyof EmployeeListItem][] = [
  ['Badge ID', 'badge_id'], ['Employee', 'full_name'], ['Email', 'email'], ['Phone', 'phone'], ['Job Position', 'job_position'],
  ['Department', 'department'], ['Shift', 'shift'], ['Work Type', 'work_type'], ['Employee Type', 'employee_type'],
  ['Job Role', 'job_role'], ['Reporting Manager', 'reporting_manager'], ['Company', 'company'], ['Date of Joining', 'date_joining'],
  ['Active', 'is_active'],
];



/** Employee business rules. */
export const employeeService = {
  async list(access: ResolvedAccess, q: EmployeeListQuery): Promise<Paged<EmployeeListItem>> {
    const { rows, total } = await employeeRepository.list(q, accessService.require(access, P.employee.view));
    return { data: rows, total, page: q.page, per_page: q.per_page };
  },

  listIds: (access: ResolvedAccess, q: Partial<EmployeeListQuery>) => employeeRepository.listIds(q, accessService.require(access, P.employee.view)),

  /** Raw record (no access checks); for internal use. */
  async load(id: number): Promise<Found> {
    const found = await employeeRepository.findById(id);
    if (!found) throw AppError.notFound('Employee not found');
    return found;
  },

  /** One employee as the viewer may see it. */
  async get(access: ResolvedAccess, id: number) {
    const found = await this.load(id);
    await accessService.requireReach(access, P.employee.view, [id]);
    return filterFields(found, accessService.fieldAccess(access, id));
  },

  nextBadgeId: () => employeeRepository.nextBadgeId(),

  /** Creates an employee; an empty Badge ID gets the next EMP#### (retries once if two saves race). */
  async create(access: ResolvedAccess, input: EmployeeInput) {
    accessService.require(access, P.employee.create);
    if (access.fields.personal !== 'edit') throw AppError.forbidden("You can't add personal details");
    if (access.fields.sensitive !== 'edit') input = { ...input, bank: undefined as never };
    await this.checkManager(null, input.work.reporting_manager_id);
    input = { ...input, work: { ...input.work, ...(await this.checkOrg(input.work)) } };
    const auto = !input.personal.badge_id;
    for (let attempt = 0; ; attempt++) {
      const personal = auto ? { ...input.personal, badge_id: await employeeRepository.nextBadgeId() } : input.personal;
      try {
        const id = await employeeRepository.create({ ...input, personal });
        return filterFields(await this.load(id), access.fields);
      } catch (err) {
        const e = err as { code?: string; constraint?: string };
        if (auto && attempt === 0 && e.code === '23505' && e.constraint === 'employees_badge_id_unique') continue;
        throw err;
      }
    }
  },

  /** Updates an employee; with `by`, the changed fields are saved to its History. */
  async update(access: ResolvedAccess, id: number, input: EmployeeInput, by?: Actor) {
    const before = await this.load(id);
    await accessService.requireReach(access, P.employee.edit, [id]);
    const fields = accessService.fieldAccess(access, id);
    // Separation of duties: nobody edits their own bank details (Super Admin aside).
    const groups = { personal: fields.personal === 'edit', bank: fields.sensitive === 'edit' && (access.all || !accessService.isSelf(access, id)) };
    if (!input.personal.badge_id) throw AppError.unprocessable('Please correct the highlighted fields', { 'personal.badge_id': 'This field is required' });
    await this.checkManager(id, input.work.reporting_manager_id);
    input = { ...input, work: { ...input.work, ...(await this.checkOrg(input.work)) } };
    await this.checkRotation(id, before, input.work);
    await employeeRepository.update(id, input, groups);
    const after = await this.load(id);
    if (by) await employeeProfileService.record(id, before, after, by);
    return filterFields(after, fields);
  },

  /** A shift or work type that a rotation moves by itself can't also be set by hand: the rotation would undo it at the next switch. */
  async checkRotation(id: number, before: Found, work: { shift_id?: number | null; work_type_id?: number | null }) {
    const changed = {
      shift: (work.shift_id ?? null) !== (before.work?.shift_id ?? null),
      work_type: (work.work_type_id ?? null) !== (before.work?.work_type_id ?? null),
    };
    const errors: Record<string, string> = {};
    for (const kind of ['shift', 'work_type'] as const) {
      if (!changed[kind]) continue;
      const rotation = await rotationRepo.activeFor(kind, id);
      if (rotation) errors[`work.${kind}_id`] = rotationBlockMessage(kind, (before.summary?.full_name ?? 'This employee'), rotation);
    }
    if (Object.keys(errors).length) throw AppError.unprocessable('Please correct the highlighted fields', errors);
  },

  /**
   * A reporting manager must exist, must not be the employee themselves, and must not report
   * (directly or further up) to the employee: that would make a loop with no top in the hierarchy.
   */
  async checkManager(id: number | null, managerId: number | null | undefined) {
    if (!managerId) return;
    if (id && managerId === id) {
      throw AppError.unprocessable('An employee cannot report to themselves', { 'work.reporting_manager_id': 'Cannot be the same employee' });
    }
    if (!(await employeeRepository.exists(managerId))) {
      throw AppError.unprocessable('Reporting manager not found', { 'work.reporting_manager_id': 'Selected manager no longer exists' });
    }
    if (id && (await employeeRepository.managerChain(managerId)).includes(id)) {
      throw AppError.unprocessable('This manager already reports to this employee', {
        'work.reporting_manager_id': 'This person reports to this employee (directly or through others), so they cannot be their manager',
      });
    }
  },

  /**
   * Department → Position → Role must line up: the position belongs to the department and the role
   * to the position. A missing department or position is filled in from the one below it.
   */
  async checkOrg(work: EmployeeInput['work']) {
    const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
    let departmentId = num(work.department_id);
    let positionId = num(work.job_position_id);
    const roleId = num(work.job_role_id);
    const { positionDepartment, rolePosition } = await employeeRepository.orgParents(positionId, roleId);
    const errors: Record<string, string> = {};
    if (roleId) {
      if (!rolePosition) errors['work.job_role_id'] = 'Selected job role no longer exists';
      else if (!positionId) positionId = rolePosition;
      else if (rolePosition !== positionId) errors['work.job_role_id'] = 'This job role is not part of the selected job position';
    }
    const { positionDepartment: dept } = positionId && positionId !== num(work.job_position_id)
      ? await employeeRepository.orgParents(positionId, null) : { positionDepartment };
    if (positionId) {
      if (!dept) errors['work.job_position_id'] = 'Selected job position no longer exists';
      else if (!departmentId) departmentId = dept;
      else if (dept !== departmentId) errors['work.job_position_id'] = 'This job position is not in the selected department';
    }
    if (Object.keys(errors).length) throw AppError.unprocessable('Please correct the highlighted fields', errors);
    return { department_id: departmentId, job_position_id: positionId, job_role_id: roleId };
  },

  /** Archive / restore. Archiving also disables the employees' logins and ends their sessions. */
  async setActive(access: ResolvedAccess, ids: number[], isActive: boolean) {
    await accessService.requireReach(access, P.employee.archive, ids);
    if (ids.some((id) => accessService.isSelf(access, id))) throw AppError.forbidden("You can't archive your own record");
    const updated = await employeeRepository.setActive(ids, isActive);
    if (!isActive) await accountRepository.deactivateForEmployees(ids);
    return { updated };
  },

  async remove(access: ResolvedAccess, ids: number[]) {
    await accessService.requireReach(access, P.employee.delete, ids);
    if (ids.some((id) => accessService.isSelf(access, id))) throw AppError.forbidden("You can't delete your own record");
    const { deleted, photos } = await employeeRepository.remove(ids);
    if (!deleted) throw AppError.notFound('Employee not found');
    photos.forEach(removeUpload);
    return { deleted };
  },

  /** Saves an uploaded photo (already validated by the upload middleware) and deletes the old file. */
  async setPhoto(access: ResolvedAccess, id: number, file: Express.Multer.File) {
    try {
      await accessService.requireReach(access, P.employee.edit, [id]);
    } catch (err) {
      discardUpload(file);
      throw err;
    }
    const old = await employeeRepository.getPhoto(id);
    if (old === undefined) {
      discardUpload(file);
      throw AppError.notFound('Employee not found');
    }
    const url = `/uploads/employees/${path.basename(file.path)}`;
    await employeeRepository.setPhoto(id, url);
    removeUpload(old);
    return { photo_url: url };
  },

  async removePhoto(access: ResolvedAccess, id: number) {
    await accessService.requireReach(access, P.employee.edit, [id]);
    const old = await employeeRepository.getPhoto(id);
    if (old === undefined) throw AppError.notFound('Employee not found');
    await employeeRepository.setPhoto(id, null);
    removeUpload(old);
    return { photo_url: null };
  },

  async exportCsv(access: ResolvedAccess, q: Partial<EmployeeListQuery>, ids?: number[]) {
    const rows = await employeeRepository.exportRows(q, accessService.require(access, P.employee.export), ids);
    const lines = [EXPORT_COLUMNS.map((column) => column[0]).join(','), ...rows.map((row) => EXPORT_COLUMNS.map((column) => csvCell(row[column[1]])).join(','))];
    return '﻿' + lines.join('\r\n');
  },
};
